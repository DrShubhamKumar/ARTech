import type { Language } from '../i18n/types';
import type { AiChatAqiContext } from '../types/aiChat';

export type AiChatErrorCode =
  | 'invalid_request'
  | 'service_unavailable'
  | 'rate_limited'
  | 'timeout'
  | 'provider_error'
  | 'network_error'
  | 'invalid_response';

export interface AiChatRequest {
  message: string;
  language: Language;
  aqiContext?: AiChatAqiContext;
}

export interface AiChatResponse {
  reply: string;
}

export class AiChatClientError extends Error {
  constructor(readonly code: AiChatErrorCode) {
    super(code);
    this.name = 'AiChatClientError';
  }
}

function isAiChatErrorCode(value: unknown): value is AiChatErrorCode {
  return (
    value === 'invalid_request' ||
    value === 'service_unavailable' ||
    value === 'rate_limited' ||
    value === 'timeout' ||
    value === 'provider_error'
  );
}

export async function sendAiChatMessage(
  request: AiChatRequest,
  fetchFn: typeof fetch = fetch,
): Promise<AiChatResponse> {
  let response: Response;
  try {
    response = await fetchFn('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
  } catch {
    throw new AiChatClientError('network_error');
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new AiChatClientError('invalid_response');
  }

  if (!response.ok) {
    if (
      typeof data === 'object' &&
      data !== null &&
      'error' in data &&
      isAiChatErrorCode(data.error)
    ) {
      throw new AiChatClientError(data.error);
    }
    if (response.status === 429) throw new AiChatClientError('rate_limited');
    if (response.status === 503) throw new AiChatClientError('service_unavailable');
    if (response.status === 504) throw new AiChatClientError('timeout');
    throw new AiChatClientError('provider_error');
  }

  if (
    typeof data !== 'object' ||
    data === null ||
    !('reply' in data) ||
    typeof data.reply !== 'string' ||
    data.reply.trim().length === 0
  ) {
    throw new AiChatClientError('invalid_response');
  }

  return { reply: data.reply };
}
