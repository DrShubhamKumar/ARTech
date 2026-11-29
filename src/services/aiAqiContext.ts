import type { AirQualityReport, AqiCategoryInfo, PollutantReading } from '../types/artech';
import {
  AI_CHAT_EUROPEAN_AQI_CATEGORY_LABELS,
  AI_CHAT_US_AQI_CATEGORY_LABELS,
  type AiChatAqiContext,
} from '../types/aiChat';

const AQI_SOURCE = 'Open-Meteo Air Quality API (Atmospheric Model)' as const;
const POLLUTANT_UNITS = new Set(['µg/m³', 'μg/m³', 'mg/m³', 'ppb', 'ppm']);
const LOCATION_LABEL_PATTERN = /^[\p{L}\p{M}\p{N}\s.'’()\-]+$/u;

function isAvailableValue(
  value: number | null,
  maximum: number,
): value is number {
  return value !== null && Number.isFinite(value) && value >= 0 && value <= maximum;
}

function createPollutantSnapshot(
  reading: PollutantReading,
): AiChatAqiContext['pollutants'][number] | null {
  if (
    !isAvailableValue(reading.value, 1_000_000) ||
    !POLLUTANT_UNITS.has(reading.unit)
  ) {
    return null;
  }
  return {
    code: reading.code,
    value: reading.value,
    unit: reading.unit,
  };
}

function getAllowedCategory<T extends string>(
  value: number | null,
  category: AqiCategoryInfo | null,
  standard: AqiCategoryInfo['standard'],
  allowedLabels: readonly T[],
): T | null {
  if (value === null || category?.standard !== standard) return null;
  return allowedLabels.find((label) => label === category.label) ?? null;
}

function cleanLocationLabel(value: string): string | undefined {
  const label = value
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/[^\p{L}\p{M}\p{N}\s.'’()\-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);
  return label && LOCATION_LABEL_PATTERN.test(label) ? label : undefined;
}

function isValidTimezone(value: string): boolean {
  if (!value || value.length > 64) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

function isValidTimestamp(value: string | null): value is string {
  if (!value) return false;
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
    if (Number(offset.slice(1, 3)) > 23 || Number(offset.slice(4, 6)) > 59) {
      return false;
    }
  }
  return Number.isFinite(Date.parse(value));
}

export function createAiChatAqiContext(
  report: AirQualityReport,
): AiChatAqiContext | null {
  if (!isValidTimezone(report.metadata.timezone)) return null;
  const locationLabel = cleanLocationLabel(report.location.name);
  const usAqiValue = isAvailableValue(report.indices.usAqi.value, 1000)
    ? report.indices.usAqi.value
    : null;
  const europeanAqiValue = isAvailableValue(
    report.indices.europeanAqi.value,
    1000,
  )
    ? report.indices.europeanAqi.value
    : null;
  return {
    ...(locationLabel ? { locationLabel } : {}),
    indices: {
      usAqi: {
        value: usAqiValue,
        category: getAllowedCategory(
          usAqiValue,
          report.indices.usAqi.category,
          'US_AQI',
          AI_CHAT_US_AQI_CATEGORY_LABELS,
        ),
        unit: 'USAQI',
      },
      europeanAqi: {
        value: europeanAqiValue,
        category: getAllowedCategory(
          europeanAqiValue,
          report.indices.europeanAqi.category,
          'EUROPEAN_AQI',
          AI_CHAT_EUROPEAN_AQI_CATEGORY_LABELS,
        ),
        unit: 'EAQI',
      },
    },
    pollutants: report.pollutants
      .map(createPollutantSnapshot)
      .filter(
        (
          reading,
        ): reading is AiChatAqiContext['pollutants'][number] => reading !== null,
      ),
    timestamp: isValidTimestamp(report.metadata.timestamp)
      ? report.metadata.timestamp
      : null,
    timezone: report.metadata.timezone,
    source: AQI_SOURCE,
    dataType: 'model_estimate',
  };
}
