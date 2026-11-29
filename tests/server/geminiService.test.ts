// @vitest-environment node
import { ApiError } from '@google/genai';
import { describe, expect, it, vi } from 'vitest';
import { parseEnv } from '../../server/config/env.js';
import {
  createGeminiService,
  type GeminiFailureCategory,
  type GeminiGenerationRequest,
  type GeminiProviderDiagnostic,
} from '../../server/services/geminiService.js';
import type { AiChatAqiContext } from '../../server/schemas/aiChatSchemas.js';

const config = parseEnv({
  NODE_ENV: 'test',
  GEMINI_API_KEY: 'AIzaSyExampleKey123',
  GEMINI_MODEL: 'test-model',
});

const TEST_CORRELATION_ID = '123e4567-e89b-42d3-a456-426614174000';
const TEST_AQI_CONTEXT: AiChatAqiContext = {
  locationLabel: 'New Delhi',
  indices: {
    usAqi: { value: 232, category: 'Very Unhealthy', unit: 'USAQI' },
    europeanAqi: { value: 128, category: 'Extremely Poor', unit: 'EAQI' },
  },
  pollutants: [{ code: 'pm2_5', value: 17.4, unit: 'µg/m³' }],
  timestamp: '2026-11-29T13:00',
  timezone: 'Asia/Kolkata',
  source: 'Open-Meteo Air Quality API (Atmospheric Model)',
  dataType: 'model_estimate',
};

const providerFailureCases = [
  {
    name: 'invalid API key',
    category: 'invalid_api_key',
    error: Object.assign(new Error('API key not valid.'), {
      status: 400,
      code: 'API_KEY_INVALID',
      requestId: 'request-invalid-key',
    }),
  },
  {
    name: 'permission denied',
    category: 'permission_denied',
    error: Object.assign(new Error('Access denied.'), {
      status: 403,
      code: 'PERMISSION_DENIED',
    }),
  },
  {
    name: 'quota exhaustion',
    category: 'quota_or_rate_limit',
    error: Object.assign(new Error('Quota exhausted.'), {
      status: 429,
      code: 'RESOURCE_EXHAUSTED',
    }),
  },
  {
    name: 'unavailable model',
    category: 'model_unavailable',
    error: Object.assign(new Error('Model not found.'), {
      status: 404,
      code: 'NOT_FOUND',
    }),
  },
  {
    name: 'network failure',
    category: 'connection_reset_or_refused',
    error: Object.assign(new Error('fetch failed.'), {
      name: 'TypeError',
      code: 'ECONNRESET',
    }),
  },
  {
    name: 'explicit abort',
    category: 'timeout_or_abort',
    error: Object.assign(new Error('request aborted'), {
      name: 'AbortError',
    }),
  },
  {
    name: 'unknown provider failure',
    category: 'unknown_provider_error',
    error: new Error('Unclassified provider failure.'),
  },
] satisfies ReadonlyArray<{
  name: string;
  category: GeminiFailureCategory;
  error: Error;
}>;

describe('Gemini service', () => {
  it('uses the configured model and keeps user content separate from translated system instructions', async () => {
    const generationRequest: GeminiGenerationRequest[] = [];
    const generateContent = vi.fn(async (request: GeminiGenerationRequest) => {
      generationRequest.push(request);
      return '  AQI is an index.  ';
    });
    const service = createGeminiService(config, { generateContent });

    const result = await service.generateReply('Explain AQI', 'hi');

    expect(result).toEqual({ ok: true, reply: 'AQI is an index.' });
    expect(generateContent).toHaveBeenCalledTimes(1);
    expect(generationRequest[0]).toMatchObject({
      model: 'test-model',
      message: 'Explain AQI',
      timeoutMs: 60_000,
      maxOutputTokens: 1024,
    });
    expect(generationRequest[0].systemInstruction).toContain('उत्तर हिंदी में दें।');
    expect(generationRequest[0].systemInstruction).not.toContain('Explain AQI');
    expect(generationRequest[0].systemInstruction).toContain(
      'Never invent current AQI',
    );
  });

  it('uses supplied model estimates without presenting them as station readings and marks stale data', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-29T12:00:00.000Z'));
    try {
      const generationRequests: GeminiGenerationRequest[] = [];
      const service = createGeminiService(config, {
        generateContent: async (request) => {
          generationRequests.push(request);
          return 'AQI is a model estimate.';
        },
      });

      expect(
        await service.generateReply(
          'Explain this dashboard reading.',
          'en',
          TEST_CORRELATION_ID,
          TEST_AQI_CONTEXT,
        ),
      ).toEqual({ ok: true, reply: 'AQI is a model estimate.' });

      const systemInstruction = generationRequests[0].systemInstruction;
      expect(systemInstruction).toContain('has not been independently verified by the server');
      expect(systemInstruction).toContain('not a physical monitoring-station reading');
      expect(systemInstruction).toContain(
        'Do not calculate or invent missing values, derive CPCB AQI, or describe estimates as CPCB observations.',
      );
      expect(systemInstruction).toContain(
        'use its supplied category label exactly as provided',
      );
      expect(systemInstruction).toContain('Never independently guess, infer, translate, or reclassify a category.');
      expect(systemInstruction).toContain(
        'The provider timestamp is more than three hours old; explicitly call this snapshot stale',
      );
      expect(systemInstruction).toContain(
        '"usAqi":{"value":232,"category":"Very Unhealthy","unit":"USAQI"}',
      );
      expect(systemInstruction).toContain(
        '"europeanAqi":{"value":128,"category":"Extremely Poor","unit":"EAQI"}',
      );
      expect(systemInstruction).not.toContain('Explain this dashboard reading.');
      expect(generationRequests[0].message).toBe('Explain this dashboard reading.');
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not call Gemini when configuration is missing', async () => {
    const generateContent = vi.fn(async () => 'should not be called');
    const service = createGeminiService(
      parseEnv({ NODE_ENV: 'test' }),
      { generateContent },
    );

    expect(await service.generateReply('Question', 'en')).toEqual({
      ok: false,
      reason: 'not_configured',
    });
    expect(generateContent).not.toHaveBeenCalled();
  });

  it('treats an empty provider response as a safe failure', async () => {
    const service = createGeminiService(config, {
      generateContent: async () => '  ',
    });

    expect(await service.generateReply('Question', 'en')).toEqual({
      ok: false,
      reason: 'empty_response',
    });
  });

  it('does not return a response terminated at the output token limit', async () => {
    const service = createGeminiService(config, {
      generateContent: async () => ({
        text: 'This is only the beginning of a truncated answer.',
        finishReason: 'MAX_TOKENS',
      }),
    });

    expect(await service.generateReply('Question', 'en')).toEqual({
      ok: false,
      reason: 'incomplete_response',
    });
  });

  it('prefers readable Unicode notation without LaTeX markup', async () => {
    const requests: GeminiGenerationRequest[] = [];
    const service = createGeminiService(config, {
      generateContent: async (request) => {
        requests.push(request);
        return 'PM₂.₅ and PM₁₀ are measured in µg/m³.';
      },
    });

    expect(await service.generateReply('Explain particles', 'en')).toEqual({
      ok: true,
      reply: 'PM₂.₅ and PM₁₀ are measured in µg/m³.',
    });
    expect(requests[0].systemInstruction).toContain(
      'Prefer Unicode particulate formulas such as PM₂.₅ and PM₁₀',
    );
    expect(requests[0].systemInstruction).toContain(
      'write units in plain text such as µg/m³ without LaTeX delimiters',
    );
  });

  it('maps the SDK fetch abort to a sanitized correlated timeout', async () => {
    const logger = vi.fn<(diagnostic: GeminiProviderDiagnostic) => void>();
    const abortError = new DOMException('private abort details', 'AbortError');
    const service = createGeminiService(config, {
      generateContent: async () => {
        throw abortError;
      },
      logger,
    });

    expect(
      await service.generateReply('Question', 'en', TEST_CORRELATION_ID),
    ).toEqual({ ok: false, reason: 'timeout' });
    expect(logger).toHaveBeenCalledWith({
      event: 'gemini_provider_failure',
      errorConstructorName: 'DOMException',
      category: 'timeout_or_abort',
      correlationId: TEST_CORRELATION_ID,
      elapsedMs: expect.any(Number),
    });
    expect(JSON.stringify(logger.mock.calls[0]?.[0])).not.toContain(
      'private abort details',
    );
  });

  it('maps an allowlisted nested network timeout to a timeout result', async () => {
    const diagnostics: GeminiProviderDiagnostic[] = [];
    const cause = Object.assign(new Error('private connection timeout'), {
      code: 'UND_ERR_CONNECT_TIMEOUT',
    });
    const service = createGeminiService(config, {
      generateContent: async () => {
        throw new TypeError('fetch failed', { cause });
      },
      logger: (diagnostic) => diagnostics.push(diagnostic),
    });

    expect(
      await service.generateReply('Question', 'en', TEST_CORRELATION_ID),
    ).toEqual({ ok: false, reason: 'timeout' });
    expect(diagnostics[0]).toMatchObject({
      category: 'timeout_or_abort',
      causeCode: 'UND_ERR_CONNECT_TIMEOUT',
      correlationId: TEST_CORRELATION_ID,
    });
    expect(JSON.stringify(diagnostics)).not.toContain(
      'private connection timeout',
    );
  });

  it('classifies an SDK HTTP 504 as an HTTP provider error', async () => {
    const diagnostics: GeminiProviderDiagnostic[] = [];
    const providerMessage = JSON.stringify({
      error: {
        code: 504,
        message: 'private upstream response',
        status: 'UNAVAILABLE',
      },
    });
    const service = createGeminiService(config, {
      generateContent: async () => {
        throw new ApiError({ message: providerMessage, status: 504 });
      },
      logger: (diagnostic) => diagnostics.push(diagnostic),
    });

    expect(await service.generateReply('Question', 'en', TEST_CORRELATION_ID)).toEqual({
      ok: false,
      reason: 'provider_error',
    });
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]).toMatchObject({
      event: 'gemini_provider_failure',
      errorConstructorName: 'ApiError',
      errorName: 'ApiError',
      httpStatus: 504,
      category: 'http_provider_error',
      correlationId: TEST_CORRELATION_ID,
      elapsedMs: expect.any(Number),
    });
    expect(Number.isInteger(diagnostics[0].elapsedMs)).toBe(true);
    expect(diagnostics[0].elapsedMs).toBeGreaterThanOrEqual(0);
    expect(diagnostics[0]).not.toHaveProperty('providerCode');
    expect(JSON.stringify(diagnostics)).not.toContain('private upstream response');
  });

  it('preserves a wrapped SDK ApiError status without parsing its message', async () => {
    const sdkError = new ApiError({
      message: '{"error":{"code":504,"status":"UNAVAILABLE"}}',
      status: 504,
    });
    const diagnostics: GeminiProviderDiagnostic[] = [];
    const service = createGeminiService(config, {
      generateContent: async () => {
        throw new Error('SDK wrapper', { cause: sdkError });
      },
      logger: (diagnostic) => diagnostics.push(diagnostic),
    });

    expect(
      await service.generateReply('Question', 'en', TEST_CORRELATION_ID),
    ).toEqual({ ok: false, reason: 'provider_error' });
    expect(diagnostics[0]).toMatchObject({
      errorConstructorName: 'Error',
      errorName: 'Error',
      causeName: 'ApiError',
      httpStatus: 504,
      category: 'http_provider_error',
      correlationId: TEST_CORRELATION_ID,
      elapsedMs: expect.any(Number),
    });
    expect(diagnostics[0]).not.toHaveProperty('providerCode');
    expect(JSON.stringify(diagnostics)).not.toContain('UNAVAILABLE');
  });

  it('extracts allowlisted codes from the structured SDK APIError field', async () => {
    const error = Object.assign(new Error('private serialized message'), {
      name: 'APIError',
      status: 503,
      error: { status: 'UNAVAILABLE', code: 'SERVICE_DISABLED' },
    });
    const diagnostics: GeminiProviderDiagnostic[] = [];
    const service = createGeminiService(config, {
      generateContent: async () => {
        throw error;
      },
      logger: (diagnostic) => diagnostics.push(diagnostic),
    });

    await service.generateReply('Question', 'en', TEST_CORRELATION_ID);

    expect(diagnostics[0]).toMatchObject({
      errorName: 'APIError',
      httpStatus: 503,
      providerCode: 'UNAVAILABLE',
      category: 'http_provider_error',
      correlationId: TEST_CORRELATION_ID,
      elapsedMs: expect.any(Number),
    });
    expect(JSON.stringify(diagnostics)).not.toContain('private serialized message');
  });

  it('does not retry or fall back to another model after an SDK HTTP 504', async () => {
    const generateContent = vi.fn(async (_request: GeminiGenerationRequest) => {
      throw new ApiError({ message: 'private upstream response', status: 504 });
    });
    const service = createGeminiService(config, {
      generateContent,
      logger: vi.fn(),
    });

    expect(
      await service.generateReply('Question', 'en', TEST_CORRELATION_ID),
    ).toEqual({ ok: false, reason: 'provider_error' });
    expect(generateContent).toHaveBeenCalledTimes(1);
    expect(generateContent.mock.calls[0]?.[0].model).toBe('test-model');
  });

  it('correlates a generic Error without logging its message', async () => {
    const diagnostics: GeminiProviderDiagnostic[] = [];
    const service = createGeminiService(config, {
      generateContent: async () => {
        throw new Error('private provider failure');
      },
      logger: (diagnostic) => diagnostics.push(diagnostic),
    });

    expect(
      await service.generateReply(
        'private prompt',
        'en',
        TEST_CORRELATION_ID,
      ),
    ).toEqual({ ok: false, reason: 'provider_error' });
    expect(diagnostics[0]).toMatchObject({
      event: 'gemini_provider_failure',
      category: 'unknown_provider_error',
      errorConstructorName: 'Error',
      errorName: 'Error',
      correlationId: TEST_CORRELATION_ID,
      elapsedMs: expect.any(Number),
    });
    expect(JSON.stringify(diagnostics)).not.toContain('private provider failure');
    expect(JSON.stringify(diagnostics)).not.toContain('private prompt');
  });

  it.each([
    ['ECONNRESET', 'connection_reset_or_refused', 'provider_error'],
    ['ETIMEDOUT', 'timeout_or_abort', 'timeout'],
  ] as const)(
    'correlates a fetch TypeError with its one-level %s cause',
    async (code, category, reason) => {
      const diagnostics: GeminiProviderDiagnostic[] = [];
      const cause = Object.assign(new Error('private socket failure'), {
        code,
      });
      const service = createGeminiService(config, {
        generateContent: async () => {
          throw new TypeError('fetch failed', { cause });
        },
        logger: (diagnostic) => diagnostics.push(diagnostic),
      });

      expect(
        await service.generateReply(
          'private prompt',
          'en',
          TEST_CORRELATION_ID,
        ),
      ).toEqual({ ok: false, reason });
      expect(diagnostics[0]).toMatchObject({
        event: 'gemini_provider_failure',
        category,
        errorConstructorName: 'TypeError',
        errorName: 'TypeError',
        causeName: 'Error',
        causeCode: code,
        correlationId: TEST_CORRELATION_ID,
        elapsedMs: expect.any(Number),
      });
      expect(JSON.stringify(diagnostics)).not.toContain('private socket failure');
      expect(JSON.stringify(diagnostics)).not.toContain('private prompt');
    },
  );

  it.each(providerFailureCases)(
    'logs safe diagnostic fields for $name',
    async ({ category, error }) => {
      const diagnostics: GeminiProviderDiagnostic[] = [];
      const service = createGeminiService(config, {
        generateContent: async () => {
          throw error;
        },
        logger: (diagnostic) => diagnostics.push(diagnostic),
      });

      expect(
        await service.generateReply(
          'Private prompt',
          'en',
          TEST_CORRELATION_ID,
        ),
      ).toEqual({
        ok: false,
        reason: category === 'timeout_or_abort' ? 'timeout' : 'provider_error',
      });
      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0]).toMatchObject({
        event: 'gemini_provider_failure',
        category,
        correlationId: TEST_CORRELATION_ID,
      });
      expect(
        Object.keys(diagnostics[0]).every((key) =>
          [
            'event',
            'category',
            'errorConstructorName',
            'errorName',
            'httpStatus',
            'causeName',
            'causeCode',
            'providerCode',
            'correlationId',
            'elapsedMs',
          ].includes(key),
        ),
      ).toBe(true);
    },
  );

  it.each([
    ['ETIMEDOUT', 'TimeoutError', 'timeout_or_abort'],
    ['ABORT_ERR', 'AbortError', 'timeout_or_abort'],
    ['ENOTFOUND', 'Error', 'dns_failure'],
    ['EAI_AGAIN', 'Error', 'dns_failure'],
    ['ECONNRESET', 'Error', 'connection_reset_or_refused'],
    ['ECONNREFUSED', 'Error', 'connection_reset_or_refused'],
    ['CERT_HAS_EXPIRED', 'Error', 'tls_failure'],
    ['ERR_TLS_CERT_ALTNAME_INVALID', 'Error', 'tls_failure'],
    ['ERR_SSL_TLSV1_ALERT_HANDSHAKE_FAILURE', 'Error', 'tls_failure'],
  ] as const)(
    'classifies nested network cause %s safely',
    async (code, causeName, category) => {
      const diagnostics: GeminiProviderDiagnostic[] = [];
      const cause = Object.assign(new Error('private nested provider message'), {
        name: causeName,
        code,
      });
      const service = createGeminiService(config, {
        generateContent: async () => {
          throw Object.assign(new Error('private top-level provider message'), {
            cause,
          });
        },
        logger: (diagnostic) => diagnostics.push(diagnostic),
      });

      expect(
        await service.generateReply(
          'private prompt',
          'en',
          TEST_CORRELATION_ID,
        ),
      ).toEqual({
        ok: false,
        reason: category === 'timeout_or_abort' ? 'timeout' : 'provider_error',
      });
      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0]).toMatchObject({
        event: 'gemini_provider_failure',
        errorConstructorName: 'Error',
        errorName: 'Error',
        causeName,
        causeCode: code,
        category,
        correlationId: TEST_CORRELATION_ID,
        elapsedMs: expect.any(Number),
      });
      const logged = JSON.stringify(diagnostics);
      expect(logged).not.toContain('private nested provider message');
      expect(logged).not.toContain('private top-level provider message');
      expect(logged).not.toContain('private prompt');
    },
  );

  it('uses a generic provider category when the cause is missing or malformed', async () => {
    for (const thrown of [
      new Error('provider failed without cause'),
      Object.assign(new Error('provider failed with malformed cause'), {
        cause: 'private cause text',
      }),
    ]) {
      const diagnostics: GeminiProviderDiagnostic[] = [];
      const service = createGeminiService(config, {
        generateContent: async () => {
          throw thrown;
        },
        logger: (diagnostic) => diagnostics.push(diagnostic),
      });

      expect(await service.generateReply('private prompt', 'en')).toEqual({
        ok: false,
        reason: 'provider_error',
      });
      expect(diagnostics[0]).toMatchObject({
        category: 'unknown_provider_error',
      });
      expect(diagnostics[0].causeName).toBeUndefined();
      expect(diagnostics[0].causeCode).toBeUndefined();
      expect(JSON.stringify(diagnostics)).not.toContain('private cause text');
    }
  });

  it('does not invoke cause or cause-code getters', async () => {
    const causeCodeGetter = vi.fn(() => 'ENOTFOUND');
    const cause = { name: 'Error' };
    const causeGetter = vi.fn(() => cause);
    Object.defineProperty(cause, 'code', { get: causeCodeGetter });
    const error = new Error('provider failed');
    Object.defineProperty(error, 'cause', { get: causeGetter });
    const diagnostics: GeminiProviderDiagnostic[] = [];
    const service = createGeminiService(config, {
      generateContent: async () => {
        throw error;
      },
      logger: (diagnostic) => diagnostics.push(diagnostic),
    });

    await service.generateReply('Question', 'en');

    expect(causeGetter).not.toHaveBeenCalled();
    expect(causeCodeGetter).not.toHaveBeenCalled();
    expect(diagnostics[0].causeName).toBeUndefined();
    expect(diagnostics[0].causeCode).toBeUndefined();
    expect(diagnostics[0].category).toBe('unknown_provider_error');

    const nestedDiagnostics: GeminiProviderDiagnostic[] = [];
    const nestedService = createGeminiService(config, {
      generateContent: async () => {
        throw Object.assign(new Error('provider failed'), { cause });
      },
      logger: (diagnostic) => nestedDiagnostics.push(diagnostic),
    });

    await nestedService.generateReply('Question', 'en');

    expect(causeCodeGetter).not.toHaveBeenCalled();
    expect(nestedDiagnostics[0]).toMatchObject({
      causeName: 'Error',
      category: 'unknown_transport_error',
    });
    expect(nestedDiagnostics[0].causeCode).toBeUndefined();
  });

  it('does not invoke the SDK APIError data getter', async () => {
    const errorDataGetter = vi.fn(() => ({
      status: 'UNAVAILABLE',
      code: 503,
    }));
    const error = Object.assign(new Error('private provider details'), {
      name: 'APIError',
      status: 503,
    });
    Object.defineProperty(error, 'error', { get: errorDataGetter });
    const diagnostics: GeminiProviderDiagnostic[] = [];
    const service = createGeminiService(config, {
      generateContent: async () => {
        throw error;
      },
      logger: (diagnostic) => diagnostics.push(diagnostic),
    });

    await service.generateReply('Question', 'en', TEST_CORRELATION_ID);

    expect(errorDataGetter).not.toHaveBeenCalled();
    expect(diagnostics[0]).toMatchObject({
      httpStatus: 503,
      category: 'http_provider_error',
      correlationId: TEST_CORRELATION_ID,
      elapsedMs: expect.any(Number),
    });
    expect(diagnostics[0]).not.toHaveProperty('providerCode');
    expect(JSON.stringify(diagnostics)).not.toContain('private provider details');
  });

  it('omits unrecognized nested codes from logs', async () => {
    const diagnostics: GeminiProviderDiagnostic[] = [];
    const service = createGeminiService(config, {
      generateContent: async () => {
        throw Object.assign(new Error('provider failed'), {
          cause: Object.assign(new Error('private cause'), {
            code: 'PRIVATE_TOKEN_CODE',
          }),
        });
      },
      logger: (diagnostic) => diagnostics.push(diagnostic),
    });

    await service.generateReply('Question', 'en');

    expect(diagnostics[0]).toMatchObject({
      causeName: 'Error',
      category: 'unknown_transport_error',
    });
    expect(diagnostics[0].causeCode).toBeUndefined();
    expect(JSON.stringify(diagnostics)).not.toContain('PRIVATE_TOKEN_CODE');
    expect(JSON.stringify(diagnostics)).not.toContain('private cause');
  });

  it('classifies unrecognized HTTP statuses as provider errors', async () => {
    const diagnostics: GeminiProviderDiagnostic[] = [];
    const service = createGeminiService(config, {
      generateContent: async () => {
        throw Object.assign(new Error('provider failed'), { status: 502 });
      },
      logger: (diagnostic) => diagnostics.push(diagnostic),
    });

    await service.generateReply('Question', 'en');

    expect(diagnostics[0]).toMatchObject({
      httpStatus: 502,
      category: 'http_provider_error',
    });
  });

  it('never logs prompts, API keys, or raw provider messages', async () => {
    const prompt = 'private user prompt';
    const apiKey = config.geminiApiKey!;
    const providerMessage = `API key not valid: ${apiKey}; prompt: ${prompt}`;
    const error = Object.assign(new Error(providerMessage), {
      status: 400,
      providerCode: 'API_KEY_INVALID',
      requestId: prompt,
    });
    const diagnostics: GeminiProviderDiagnostic[] = [];
    const service = createGeminiService(config, {
      generateContent: async () => {
        throw error;
      },
      logger: (diagnostic) => diagnostics.push(diagnostic),
    });

    expect(await service.generateReply(prompt, 'en')).toEqual({
      ok: false,
      reason: 'provider_error',
    });
    const logged = JSON.stringify(diagnostics);
    expect(logged).not.toContain(apiKey);
    expect(logged).not.toContain(prompt);
    expect(logged).not.toContain(providerMessage);
    expect(diagnostics[0]).toMatchObject({
      category: 'invalid_api_key',
      httpStatus: 400,
      providerCode: 'API_KEY_INVALID',
    });
    expect(diagnostics[0]).not.toHaveProperty('requestId');
  });

  it('uses the default structured logger with only sanitized diagnostic fields', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const service = createGeminiService(config, {
      generateContent: async () => {
        throw Object.assign(new Error('Raw provider failure and private prompt.'), {
          status: 502,
          requestId: 'request-safe-123',
        });
      },
    });

    try {
      await service.generateReply('private prompt', 'en');

      expect(log).toHaveBeenCalledTimes(1);
      const logLine = log.mock.calls[0]?.[0];
      expect(typeof logLine).toBe('string');
      const record = JSON.parse(String(logLine)) as Record<string, unknown>;
      expect(record).toEqual({
        event: 'gemini_provider_failure',
        category: 'http_provider_error',
        errorConstructorName: 'Error',
        errorName: 'Error',
        httpStatus: 502,
        correlationId: expect.stringMatching(
          /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
        ),
        elapsedMs: expect.any(Number),
      });
      expect(String(logLine)).not.toContain('Raw provider failure');
      expect(String(logLine)).not.toContain('private prompt');
    } finally {
      log.mockRestore();
    }
  });

  it('does not fail when a thrown value has no SDK metadata', async () => {
    const diagnostics: GeminiProviderDiagnostic[] = [];
    const service = createGeminiService(config, {
      generateContent: async () => {
        throw 'unstructured private data';
      },
      logger: (diagnostic) => diagnostics.push(diagnostic),
    });

    expect(await service.generateReply('Question', 'en')).toEqual({
      ok: false,
      reason: 'provider_error',
    });
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]).toMatchObject({
      event: 'gemini_provider_failure',
      category: 'unknown_provider_error',
      correlationId: expect.stringMatching(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      ),
      elapsedMs: expect.any(Number),
    });
  });
});
