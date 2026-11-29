import type { AiConsent } from '../types/artech';

export const AI_CONSENT_STORAGE_KEY = 'ai-consent';

export function isAiConsent(value: unknown): value is AiConsent {
  return value === 'unset' || value === 'allow_ai' || value === 'aqi_only';
}
