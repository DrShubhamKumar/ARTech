// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { isGeminiApiKeyValid, parseEnv } from '../../server/config/env.js';
import { verifyGeminiConnection } from '../../server/scripts/verifyGemini.js';

describe('Environment parsing & Gemini verification guard', () => {
  it('defaults GEMINI_MODEL to gemini-3.8-flash and marks placeholder keys invalid', () => {
    const env = parseEnv({
      GEMINI_API_KEY: 'your_gemini_api_key_here',
    });

    expect(env.geminiModel).toBe('gemini-3.8-flash');
    expect(env.geminiConfigured).toBe(false);
    expect(env.geminiApiKey).toBeUndefined();
    expect(env.port).toBe(3001);
  });

  it('rejects invalid port numbers', () => {
    expect(() => parseEnv({ PORT: '99999' })).toThrow();
  });

  it('validates real vs placeholder Gemini keys', () => {
    expect(isGeminiApiKeyValid(undefined)).toBe(false);
    expect(isGeminiApiKeyValid('')).toBe(false);
    expect(isGeminiApiKeyValid('your_gemini_api_key_here')).toBe(false);
    expect(isGeminiApiKeyValid('AIzaSyExampleKey123')).toBe(true);
  });

  it('skips live Gemini verification cleanly when API key is missing and never substitutes another model', async () => {
    const result = await verifyGeminiConnection({
      apiKey: 'your_gemini_api_key_here',
      model: 'gemini-3.8-flash',
    });

    expect(result.status).toBe('skipped_no_key');
    expect(result.configuredModel).toBe('gemini-3.8-flash');
    expect(result.errorMessage).toContain('GEMINI_API_KEY');
  });
});
