import { describe, expect, it, vi } from 'vitest';
import {
  AiChatClientError,
  sendAiChatMessage,
} from '../../src/services/aiChatClient';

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
