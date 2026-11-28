import { en } from '../i18n/en';
import { hi } from '../i18n/hi';
import { gu } from '../i18n/gu';
import { bn } from '../i18n/bn';
import { mr } from '../i18n/mr';
import { ta } from '../i18n/ta';
import { te } from '../i18n/te';
import { kn } from '../i18n/kn';
import { ml } from '../i18n/ml';
import { pa } from '../i18n/pa';
import { or } from '../i18n/or';
import { as } from '../i18n/as';
import { ur } from '../i18n/ur';
import type { Language, TranslationDictionary } from '../i18n/types';

export const dictionaries = {
  en,
  hi,
  gu,
  bn,
  mr,
  ta,
  te,
  kn,
  ml,
  pa,
  or,
  as,
  ur,
} satisfies Record<Language, TranslationDictionary>;

export function isLanguage(value: unknown): value is Language {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(dictionaries, value)
  );
}

export function useTranslation(language: Language): TranslationDictionary {
  return dictionaries[language];
}
