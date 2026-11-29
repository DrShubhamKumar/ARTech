import { describe, expect, it, vi } from 'vitest';
import {
  AiChatClientError,
  sendAiChatMessage,
} from '../../src/services/aiChatClient';
import type { AiChatAqiContext } from '../../src/types/aiChat';

describe('AI chat API client', () => {
  it('posts only the message and selected language to the same-origin endpoint', async () => {
    const fetchFn = vi.fn(async () => new Response(
      JSON.stringify({ reply: 'AQI is an index.' }),
      { status: 200 },
    ));

    await expect(
      sendAiChatMessage(
        { message: 'What is AQI?', language: 'ur' },
        fetchFn as unknown as typeof fetch,
      ),
    ).resolves.toEqual({ reply: 'AQI is an index.' });

    expect(fetchFn).toHaveBeenCalledWith('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'What is AQI?', language: 'ur' }),
    });
  });

  it('includes only the supplied minimized AQI context when present', async () => {
    const aqiContext: AiChatAqiContext = {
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
    };
    const fetchFn = vi.fn(async () =>
      new Response(JSON.stringify({ reply: 'Current model estimate noted.' }), {
        status: 200,
      }),
    );

    await sendAiChatMessage(
      { message: 'What does this reading mean?', language: 'en', aqiContext },
      fetchFn as unknown as typeof fetch,
    );

    expect(fetchFn).toHaveBeenCalledWith('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'What does this reading mean?',
        language: 'en',
        aqiContext,
      }),
    });
  });

  it('maps server and network failures to stable client error codes', async () => {
    const limitedFetch = vi.fn(async () =>
      new Response(JSON.stringify({ error: 'rate_limited' }), { status: 429 }),
    );
    const failedFetch = vi.fn(async () => {
      throw new Error('network detail');
    });

    await expect(
      sendAiChatMessage(
        { message: 'Question', language: 'en' },
        limitedFetch as unknown as typeof fetch,
      ),
    ).rejects.toEqual(new AiChatClientError('rate_limited'));
    await expect(
      sendAiChatMessage(
        { message: 'Question', language: 'en' },
        failedFetch as unknown as typeof fetch,
      ),
    ).rejects.toEqual(new AiChatClientError('network_error'));
  });

  it('rejects malformed success payloads without exposing response content', async () => {
    const fetchFn = vi.fn(async () =>
      new Response(JSON.stringify({ reply: '' }), { status: 200 }),
    );

    await expect(
      sendAiChatMessage(
        { message: 'Question', language: 'en' },
        fetchFn as unknown as typeof fetch,
      ),
    ).rejects.toEqual(new AiChatClientError('invalid_response'));
  });
});
