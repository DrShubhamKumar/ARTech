import { describe, expect, it } from 'vitest';
import { en } from '../../src/i18n/en';
import { hi } from '../../src/i18n/hi';
import type { Language, TranslationDictionary } from '../../src/i18n/types';
import { dictionaries, useTranslation } from '../../src/hooks/useTranslation';

function dictionaryKeyPaths(value: object, prefix = ''): string[] {
  const record = value as Record<string, unknown>;
  const entries = Object.keys(record).map((key) => [key, record[key]] as const);
  return entries.flatMap(([key, child]) => {
    const path = `${prefix}${key}`;
    return typeof child === 'object' && child !== null
      ? dictionaryKeyPaths(child, `${path}.`)
      : [path];
  });
}

describe('useTranslation', () => {
  it('selects the English dictionary', () => {
    expect(useTranslation('en')).toBe(en);
    expect(useTranslation('en').location.search.button).toBe('Search');
  });

  it('selects the Hindi dictionary', () => {
    expect(useTranslation('hi')).toBe(hi);
    expect(useTranslation('hi').location.search.button).toBe('खोजें');
  });

  it('keeps both dictionaries compatible with the shared key structure', () => {
    const english: TranslationDictionary = en;
    const hindi: TranslationDictionary = hi;

    expect(dictionaryKeyPaths(hindi).sort()).toEqual(
      dictionaryKeyPaths(english).sort(),
    );
    expect(english.dashboard.aqi.cpcbUnavailableTitle).toBe(
      'CPCB National AQI (Verified Station Only)',
    );
    expect(hindi.dashboard.aqi.cpcbUnavailableTitle).toBe(
      'CPCB राष्ट्रीय AQI (केवल सत्यापित स्टेशन)',
    );
  });

  it('registers every supported language with identical nested keys', () => {
    const supportedLanguages = Object.keys(dictionaries) as Language[];
    expect(supportedLanguages).toHaveLength(13);

    for (const language of supportedLanguages) {
      expect(useTranslation(language)).toBe(dictionaries[language]);
      expect(dictionaryKeyPaths(dictionaries[language]).sort()).toEqual(
        dictionaryKeyPaths(en).sort(),
      );
      expect(dictionaries[language].dashboard.forecast.legendPm25).toBe(
        'PM2.5 (µg/m³)',
      );
      expect(dictionaries[language].dashboard.forecast.legendPm10).toBe(
        'PM10 (µg/m³)',
      );
      expect(dictionaries[language].dashboard.forecast.legendUsAqi).toBe(
        'US AQI',
      );
      expect(dictionaries[language].dashboard.forecast.legendEuropeanAqi).toBe(
        'European AQI',
      );
    }
  });
});
