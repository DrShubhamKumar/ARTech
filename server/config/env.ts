import dotenv from 'dotenv';
import { z } from 'zod';

const PLACEHOLDER_KEYS = new Set([
  'your_gemini_api_key_here',
  'replace_me',
  'changeme',
]);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().trim().min(1).default('gemini-3.8-flash'),
  ALLOWED_ORIGINS: z.string().default('http://localhost:5173'),
  WAQI_API_TOKEN: z.string().optional(),
  CPCB_API_KEY: z.string().optional(),
  CPCB_API_URL: z.string().optional(),
  GEOAPIFY_API_KEY: z.string().optional(),
  GOOGLE_PLACES_API_KEY: z.string().optional(),
});

export interface AppEnv {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  geminiApiKey: string | undefined;
  geminiConfigured: boolean;
  geminiModel: string;
  allowedOrigins: string[];
  waqiConfigured: boolean;
  cpcbConfigured: boolean;
  geoapifyApiKey: string | undefined;
  geoapifyConfigured: boolean;
  googlePlacesApiKey: string | undefined;
  googlePlacesConfigured: boolean;
}

/**
 * Returns true only when a non-placeholder Gemini API key string is present.
 */
export function isGeminiApiKeyValid(apiKey?: string): boolean {
  if (!apiKey) return false;
  const trimmed = apiKey.trim();
  return trimmed.length > 0 && !PLACEHOLDER_KEYS.has(trimmed);
}

/**
 * Validates raw environment variables into a typed server configuration object.
 */
export function parseEnv(rawEnv: Record<string, string | undefined>): AppEnv {
  const parsed = envSchema.parse(rawEnv);
  const allowedOrigins = parsed.ALLOWED_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return {
    nodeEnv: parsed.NODE_ENV,
    port: parsed.PORT,
    geminiApiKey: isGeminiApiKeyValid(parsed.GEMINI_API_KEY)
      ? parsed.GEMINI_API_KEY!.trim()
      : undefined,
    geminiConfigured: isGeminiApiKeyValid(parsed.GEMINI_API_KEY),
    geminiModel: parsed.GEMINI_MODEL,
    allowedOrigins,
    waqiConfigured: Boolean(parsed.WAQI_API_TOKEN?.trim()),
    cpcbConfigured: Boolean(parsed.CPCB_API_KEY?.trim() && parsed.CPCB_API_URL?.trim()),
    geoapifyApiKey: parsed.GEOAPIFY_API_KEY?.trim() || undefined,
    geoapifyConfigured: Boolean(parsed.GEOAPIFY_API_KEY?.trim()),
    googlePlacesApiKey: parsed.GOOGLE_PLACES_API_KEY?.trim() || undefined,
    googlePlacesConfigured: Boolean(parsed.GOOGLE_PLACES_API_KEY?.trim()),
  };
}

/**
 * Loads `.env` from disk and returns validated server configuration.
 */
export function loadEnv(): AppEnv {
  dotenv.config();
  return parseEnv(process.env);
}
