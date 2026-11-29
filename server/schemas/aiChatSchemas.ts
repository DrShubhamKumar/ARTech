import { z } from 'zod';
import {
  getEuropeanAqiCategory,
  getUsAqiCategory,
} from '../services/cpcbStandards.js';

const AQI_CONTEXT_SOURCE = 'Open-Meteo Air Quality API (Atmospheric Model)';
const usAqiCategoryLabels = [
  'Good',
  'Moderate',
  'Unhealthy for Sensitive Groups',
  'Unhealthy',
  'Very Unhealthy',
  'Hazardous',
] as const;
const europeanAqiCategoryLabels = [
  'Good',
  'Fair',
  'Moderate',
  'Poor',
  'Very Poor',
  'Extremely Poor',
] as const;
const pollutantCodes = ['pm2_5', 'pm10', 'no2', 'o3', 'so2', 'co'] as const;
const pollutantUnits = ['µg/m³', 'μg/m³', 'mg/m³', 'ppb', 'ppm'] as const;
const locationLabelPattern = /^[\p{L}\p{M}\p{N}\s.'’()\-]+$/u;

function isValidAqiTimestamp(value: string): boolean {
  const match =
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})?$/.exec(
      value,
    );
  if (!match) return false;

  const [, yearText, monthText, dayText, hourText, minuteText, secondText, offset] =
    match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const second = Number(secondText ?? 0);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    return false;
  }
  if (offset && offset !== 'Z') {
    const offsetHour = Number(offset.slice(1, 3));
    const offsetMinute = Number(offset.slice(4, 6));
    if (offsetHour > 23 || offsetMinute > 59) return false;
  }
  return Number.isFinite(Date.parse(value));
}

function isValidTimezone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

const aqiContextSchema = z
  .object({
    locationLabel: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .regex(locationLabelPattern)
      .optional(),
    indices: z
      .object({
        usAqi: z
          .object({
            value: z.number().finite().min(0).max(1000).nullable(),
            category: z.enum(usAqiCategoryLabels).nullable(),
            unit: z.literal('USAQI'),
          })
          .strict(),
        europeanAqi: z
          .object({
            value: z.number().finite().min(0).max(1000).nullable(),
            category: z.enum(europeanAqiCategoryLabels).nullable(),
            unit: z.literal('EAQI'),
          })
          .strict(),
      })
      .strict(),
    pollutants: z
      .array(
        z
          .object({
            code: z.enum(pollutantCodes),
            value: z.number().finite().min(0).max(1_000_000),
            unit: z.enum(pollutantUnits),
          })
          .strict(),
      )
      .max(pollutantCodes.length)
      .superRefine((pollutants, context) => {
        const codes = pollutants.map((pollutant) => pollutant.code);
        if (new Set(codes).size !== codes.length) {
          context.addIssue({
            code: 'custom',
            message: 'Pollutant codes must be unique.',
          });
        }
      }),
    timestamp: z
      .string()
      .min(16)
      .max(40)
      .refine(isValidAqiTimestamp)
      .nullable(),
    timezone: z.string().trim().min(1).max(64).refine(isValidTimezone),
    source: z.literal(AQI_CONTEXT_SOURCE),
    dataType: z.literal('model_estimate'),
  })
  .strict()
  .superRefine((context, refinement) => {
    const indices = [
      {
        key: 'usAqi',
        value: context.indices.usAqi.value,
        category: context.indices.usAqi.category,
        expectedCategory: context.indices.usAqi.value === null
          ? null
          : getUsAqiCategory(context.indices.usAqi.value).label,
      },
      {
        key: 'europeanAqi',
        value: context.indices.europeanAqi.value,
        category: context.indices.europeanAqi.category,
        expectedCategory: context.indices.europeanAqi.value === null
          ? null
          : getEuropeanAqiCategory(context.indices.europeanAqi.value).label,
      },
    ] as const;

    for (const index of indices) {
      if (
        (index.value === null && index.category !== null) ||
        (index.category !== null && index.category !== index.expectedCategory)
      ) {
        refinement.addIssue({
          code: 'custom',
          path: ['indices', index.key, 'category'],
          message: 'AQI category must match its index scale and value.',
        });
      }
    }
  });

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
    aqiContext: aqiContextSchema.optional(),
  })
  .strict();

export const aiChatResponseSchema = z
  .object({
    reply: z.string().min(1),
  })
  .strict();

export type AiChatRequest = z.infer<typeof aiChatRequestSchema>;
export type AiChatLanguage = AiChatRequest['language'];
export type AiChatAqiContext = NonNullable<AiChatRequest['aqiContext']>;
export type AiChatResponse = z.infer<typeof aiChatResponseSchema>;
