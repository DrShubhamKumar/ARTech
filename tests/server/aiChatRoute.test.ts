// @vitest-environment node
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../../server/app.js';
import { parseEnv } from '../../server/config/env.js';
import { AI_CHAT_LANGUAGES } from '../../server/schemas/aiChatSchemas.js';
import type { GeminiService } from '../../server/services/geminiService.js';
import { createGeminiService } from '../../server/services/geminiService.js';
import { dictionaries } from '../../src/hooks/useTranslation';

const config = parseEnv({ NODE_ENV: 'test', PORT: '3001' });
const CORRELATION_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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
