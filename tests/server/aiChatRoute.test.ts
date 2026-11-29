// @vitest-environment node
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../../server/app.js';
import { parseEnv } from '../../server/config/env.js';
import {
  AI_CHAT_LANGUAGES,
  aiChatRequestSchema,
} from '../../server/schemas/aiChatSchemas.js';
import type { GeminiService } from '../../server/services/geminiService.js';
import { createGeminiService } from '../../server/services/geminiService.js';
import { dictionaries } from '../../src/hooks/useTranslation';

const config = parseEnv({ NODE_ENV: 'test', PORT: '3001' });
const CORRELATION_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const VALID_AQI_CONTEXT = {
  locationLabel: 'New Delhi',
  indices: {
    usAqi: { value: 88, category: 'Moderate', unit: 'USAQI' },
    europeanAqi: { value: null, category: null, unit: 'EAQI' },
  },
  pollutants: [{ code: 'pm2_5', value: 17.4, unit: 'µg/m³' }],
  timestamp: '2026-11-29T13:00',
  timezone: 'Asia/Kolkata',
  source: 'Open-Meteo Air Quality API (Atmospheric Model)',
  dataType: 'model_estimate',
} as const;

function createService(
  result: Awaited<ReturnType<GeminiService['generateReply']>> = {
    ok: true,
    reply: 'PM2.5 is fine particulate matter.',
  },
): GeminiService {
  return {
    generateReply: vi.fn(async () => result),
  };
}

describe('POST /api/ai/chat', () => {
  it('keeps the backend language registry aligned with all frontend dictionaries', () => {
    expect([...AI_CHAT_LANGUAGES].sort()).toEqual(
      Object.keys(dictionaries).sort(),
    );
  });

  it('accepts a valid question and returns a mocked assistant response', async () => {
    const geminiService = createService();
    const app = createApp({ config, serveStatic: false, geminiService });

    const response = await request(app)
      .post('/api/ai/chat')
      .send({ message: 'What is PM2.5?', language: 'en' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ reply: 'PM2.5 is fine particulate matter.' });
    expect(geminiService.generateReply).toHaveBeenCalledWith(
      'What is PM2.5?',
      'en',
      expect.stringMatching(CORRELATION_ID_PATTERN),
    );
    expect(response.body).not.toHaveProperty('correlationId');
  });

  it('accepts and forwards a validated AQI-only snapshot', async () => {
    const geminiService = createService();
    const app = createApp({ config, serveStatic: false, geminiService });

    const response = await request(app)
      .post('/api/ai/chat')
      .send({
        message: 'What does this reading mean?',
        language: 'en',
        aqiContext: VALID_AQI_CONTEXT,
      });

    expect(response.status).toBe(200);
    expect(geminiService.generateReply).toHaveBeenCalledWith(
      'What does this reading mean?',
      'en',
      expect.stringMatching(CORRELATION_ID_PATTERN),
      VALID_AQI_CONTEXT,
    );
  });

  it('accepts an AQI snapshot when pollutant values are unavailable', () => {
    expect(
      aiChatRequestSchema.safeParse({
        message: 'What is available?',
        language: 'en',
        aqiContext: {
          ...VALID_AQI_CONTEXT,
          pollutants: [],
        },
      }).success,
    ).toBe(true);
  });

  it('accepts the exact dashboard categories for both AQI scales', () => {
    expect(
      aiChatRequestSchema.safeParse({
        message: 'What do these categories mean?',
        language: 'en',
        aqiContext: {
          ...VALID_AQI_CONTEXT,
          indices: {
            usAqi: {
              value: 232,
              category: 'Very Unhealthy',
              unit: 'USAQI',
            },
            europeanAqi: {
              value: 128,
              category: 'Extremely Poor',
              unit: 'EAQI',
            },
          },
        },
      }).success,
    ).toBe(true);
  });

  it('returns a safe provider failure instead of a partial response when Gemini hits its output limit', async () => {
    const geminiService = createService({
      ok: false,
      reason: 'incomplete_response',
    });
    const app = createApp({ config, serveStatic: false, geminiService });

    const response = await request(app)
      .post('/api/ai/chat')
      .send({ message: 'Explain air quality', language: 'en' });

    expect(response.status).toBe(502);
    expect(response.body).toEqual({ error: 'provider_error' });
  });

  it.each([
    {
      ...VALID_AQI_CONTEXT,
      indices: {
        ...VALID_AQI_CONTEXT.indices,
        usAqi: { value: Number.POSITIVE_INFINITY, unit: 'USAQI' },
      },
    },
    {
      ...VALID_AQI_CONTEXT,
      pollutants: [{ code: 'pm2.5', value: 17.4, unit: 'µg/m³' }],
    },
    {
      ...VALID_AQI_CONTEXT,
      pollutants: [{ code: 'pm2_5', value: -1, unit: 'µg/m³' }],
    },
    {
      ...VALID_AQI_CONTEXT,
      pollutants: [{ code: 'pm2_5', value: 17.4, unit: 'made-up-unit' }],
    },
    {
      ...VALID_AQI_CONTEXT,
      indices: {
        ...VALID_AQI_CONTEXT.indices,
        europeanAqi: { value: 128, category: 'Poor', unit: 'EAQI' },
      },
    },
    {
      ...VALID_AQI_CONTEXT,
      indices: {
        ...VALID_AQI_CONTEXT.indices,
        usAqi: { value: 232, category: 'Poor', unit: 'USAQI' },
      },
    },
    { ...VALID_AQI_CONTEXT, timestamp: 'not-a-provider-timestamp' },
    { ...VALID_AQI_CONTEXT, timezone: 'not/a-real-timezone' },
    { ...VALID_AQI_CONTEXT, coordinates: [28.6, 77.2] },
  ])('rejects malformed or out-of-allowlist AQI context', async (aqiContext) => {
    expect(
      aiChatRequestSchema.safeParse({
        message: 'What is AQI?',
        language: 'en',
        aqiContext,
      }).success,
    ).toBe(false);
  });

  it.each([
    [{ message: '', language: 'en' }],
    [{ message: 'x'.repeat(1501), language: 'en' }],
    [{ message: 'What is AQI?', language: 'xx' }],
    [{ message: 'What is AQI?', language: 'en', familyProfile: { members: [] } }],
  ])('rejects invalid or out-of-scope request bodies', async (body) => {
    const geminiService = createService();
    const app = createApp({ config, serveStatic: false, geminiService });

    const response = await request(app).post('/api/ai/chat').send(body);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: 'invalid_request' });
    expect(geminiService.generateReply).not.toHaveBeenCalled();
  });

  it('returns a safe unavailable response when Gemini is not configured', async () => {
    const app = createApp({ config, serveStatic: false });

    const response = await request(app)
      .post('/api/ai/chat')
      .send({ message: 'What is AQI?', language: 'en' });

    expect(response.status).toBe(503);
    expect(response.body).toEqual({ error: 'service_unavailable' });
  });

  it('maps provider failures to a safe response without exposing raw errors or credentials', async () => {
    const secretKey = 'AIzaSyExampleKey123';
    const diagnostics = vi.fn();
    const service = createGeminiService(
      parseEnv({ NODE_ENV: 'test', GEMINI_API_KEY: secretKey }),
      {
        generateContent: async () => {
          throw new Error(`provider failure ${secretKey} private prompt`);
        },
        logger: diagnostics,
      },
    );
    const generateReply = vi.spyOn(service, 'generateReply');
    const app = createApp({ config, serveStatic: false, geminiService: service });

    const response = await request(app)
      .post('/api/ai/chat')
      .send({ message: 'private prompt', language: 'en' });

    expect(response.status).toBe(502);
    expect(response.body).toEqual({ error: 'provider_error' });
    expect(JSON.stringify(response.body)).not.toContain(secretKey);
    expect(JSON.stringify(response.body)).not.toContain('private prompt');
    expect(diagnostics).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(diagnostics.mock.calls[0]?.[0])).not.toContain(secretKey);
    expect(JSON.stringify(diagnostics.mock.calls[0]?.[0])).not.toContain('private prompt');
    const correlationId = generateReply.mock.calls[0]?.[2];
    expect(correlationId).toMatch(CORRELATION_ID_PATTERN);
    expect(diagnostics.mock.calls[0]?.[0]).toMatchObject({
      correlationId,
      elapsedMs: expect.any(Number),
    });
    expect(JSON.stringify(response.body)).not.toContain(String(correlationId));
  });

  it('returns a predictable timeout response', async () => {
    const service = createGeminiService(configWithKey(), {
      generateContent: async () => {
        throw new DOMException('private abort details', 'AbortError');
      },
      logger: vi.fn(),
    });
    const app = createApp({ config, serveStatic: false, geminiService: service });

    const response = await request(app)
      .post('/api/ai/chat')
      .send({ message: 'What is AQI?', language: 'en' });

    expect(response.status).toBe(504);
    expect(response.body).toEqual({ error: 'timeout' });
  });

  it('applies the dedicated AI rate limit', async () => {
    const app = createApp({
      config,
      serveStatic: false,
      geminiService: createService(),
    });

    const responses = await Promise.all(
      Array.from({ length: 11 }, () =>
        request(app)
          .post('/api/ai/chat')
          .send({ message: 'What is AQI?', language: 'en' }),
      ),
    );

    expect(responses.filter((response) => response.status === 200)).toHaveLength(10);
    const limited = responses.find((response) => response.status === 429);
    expect(limited?.body).toEqual({ error: 'rate_limited' });
  });
});

function configWithKey() {
  return parseEnv({
    NODE_ENV: 'test',
    GEMINI_API_KEY: 'AIzaSyExampleKey123',
  });
}
