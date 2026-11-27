import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import { isGeminiApiKeyValid } from '../config/env.js';

export interface GeminiVerificationResult {
  status: 'verified' | 'skipped_no_key' | 'error';
  configuredModel: string;
  responseModelVersion?: string;
  replyPreview?: string;
  errorMessage?: string;
}

/**
 * Verifies live API connectivity against the exact configured Gemini model.
 * Never substitutes another model if the configured model fails.
 */
export async function verifyGeminiConnection(options?: {
  apiKey?: string;
  model?: string;
}): Promise<GeminiVerificationResult> {
  const apiKey = options?.apiKey ?? process.env.GEMINI_API_KEY;
  const configuredModel = (options?.model ?? process.env.GEMINI_MODEL ?? 'gemini-3.8-flash').trim();

  if (!isGeminiApiKeyValid(apiKey)) {
    return {
      status: 'skipped_no_key',
      configuredModel,
      errorMessage:
        'GEMINI_API_KEY is missing or still set to a placeholder. Add a valid key in .env to run real verification.',
    };
  }

  try {
    const ai = new GoogleGenAI({ apiKey: apiKey!.trim() });
    const response = await ai.models.generateContent({
      model: configuredModel,
      contents: 'Reply with exactly one short line: ARTECH_GEMINI_OK',
    });

    const text = response.text?.trim() ?? '';
    return {
      status: 'verified',
      configuredModel,
      responseModelVersion: response.modelVersion,
      replyPreview: text.slice(0, 120),
    };
  } catch (error) {
    return {
      status: 'error',
      configuredModel,
      errorMessage: error instanceof Error ? error.message : String(error),
    };
  }
}

const isEntryPoint =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isEntryPoint) {
  dotenv.config();
  const result = await verifyGeminiConnection();

  console.log('--- ARTech Gemini API Verification ---');
  console.log(`Configured Model : ${result.configuredModel}`);
  console.log(`Status           : ${result.status}`);

  if (result.status === 'verified') {
    if (result.responseModelVersion) {
      console.log(`Model Version    : ${result.responseModelVersion}`);
    }
    console.log(`Reply Preview    : ${result.replyPreview}`);
    process.exitCode = 0;
  } else {
    console.error(`Details          : ${result.errorMessage}`);
    process.exitCode = 1;
  }
}
