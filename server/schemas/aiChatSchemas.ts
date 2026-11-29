import { z } from 'zod';

export const AI_CHAT_LANGUAGES = [
  'en',
  'hi',
  'gu',
  'bn',
  'mr',
  'ta',
  'te',
  'kn',
  'ml',
  'pa',
  'or',
  'as',
  'ur',
] as const;

export const aiChatRequestSchema = z
  .object({
    message: z.string().trim().min(1).max(1500),
    language: z.enum(AI_CHAT_LANGUAGES),
  })
  .strict();

export const aiChatResponseSchema = z
  .object({
    reply: z.string().min(1),
  })
  .strict();

export type AiChatRequest = z.infer<typeof aiChatRequestSchema>;
export type AiChatLanguage = AiChatRequest['language'];
export type AiChatResponse = z.infer<typeof aiChatResponseSchema>;
