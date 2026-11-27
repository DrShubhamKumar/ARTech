export type AqiIndexStandard = 'CPCB_NAQI' | 'US_AQI' | 'EUROPEAN_AQI';

export interface AqiCategoryInfo {
  standard: AqiIndexStandard;
  label: string;
  labelHi: string;
  min: number;
  max: number | null;
  tone: 'good' | 'satisfactory' | 'moderate' | 'poor' | 'very_poor' | 'severe';
}

/**
 * Official India CPCB National Air Quality Index (NAQI) categories (0-500).
 * Apply ONLY to observations obtained from a verified CPCB source.
 */
export const CPCB_NAQI_CATEGORIES: readonly AqiCategoryInfo[] = [
  { standard: 'CPCB_NAQI', label: 'Good', labelHi: 'अच्छा', min: 0, max: 50, tone: 'good' },
  { standard: 'CPCB_NAQI', label: 'Satisfactory', labelHi: 'संतोषजनक', min: 51, max: 100, tone: 'satisfactory' },
  { standard: 'CPCB_NAQI', label: 'Moderate', labelHi: 'मध्यम', min: 101, max: 200, tone: 'moderate' },
  { standard: 'CPCB_NAQI', label: 'Poor', labelHi: 'खराब', min: 201, max: 300, tone: 'poor' },
  { standard: 'CPCB_NAQI', label: 'Very Poor', labelHi: 'बहुत खराब', min: 301, max: 400, tone: 'very_poor' },
  { standard: 'CPCB_NAQI', label: 'Severe', labelHi: 'गंभीर', min: 401, max: 500, tone: 'severe' },
];

/**
 * Maps a verified CPCB NAQI numeric value (0-500) to its official CPCB category.
 * Requires explicit `source === 'verified_cpcb'` to prevent mislabelling US/EU indices.
 */
export function getCpcbCategory(
  value: number,
  source: 'verified_cpcb',
): AqiCategoryInfo {
  if (source !== 'verified_cpcb') {
    throw new Error('CPCB NAQI categories may only be applied to verified CPCB readings.');
  }
  if (!Number.isFinite(value) || value < 0 || value > 500) {
    throw new RangeError(`CPCB NAQI value must be between 0 and 500. Received: ${value}`);
  }

  const rounded = Math.round(value);
  const match = CPCB_NAQI_CATEGORIES.find(
    (cat) => rounded >= cat.min && (cat.max === null || rounded <= cat.max),
  );
  if (!match) {
    return CPCB_NAQI_CATEGORIES[CPCB_NAQI_CATEGORIES.length - 1];
  }
  return match;
}

/**
 * Maps a US EPA AQI value (as reported by Open-Meteo `us_aqi`) to US EPA categories.
 */
export function getUsAqiCategory(value: number): AqiCategoryInfo {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`US AQI value must be >= 0. Received: ${value}`);
  }
  const rounded = Math.round(value);
  if (rounded <= 50) {
    return { standard: 'US_AQI', label: 'Good', labelHi: 'अच्छा (US EPA)', min: 0, max: 50, tone: 'good' };
  }
  if (rounded <= 100) {
    return { standard: 'US_AQI', label: 'Moderate', labelHi: 'मध्यम (US EPA)', min: 51, max: 100, tone: 'satisfactory' };
  }
  if (rounded <= 150) {
    return {
      standard: 'US_AQI',
      label: 'Unhealthy for Sensitive Groups',
      labelHi: 'संवेदनशील समूहों के लिए अस्वस्थ (US EPA)',
      min: 101,
      max: 150,
      tone: 'moderate',
    };
  }
  if (rounded <= 200) {
    return { standard: 'US_AQI', label: 'Unhealthy', labelHi: 'अस्वस्थ (US EPA)', min: 151, max: 200, tone: 'poor' };
  }
  if (rounded <= 300) {
    return {
      standard: 'US_AQI',
      label: 'Very Unhealthy',
      labelHi: 'बहुत अस्वस्थ (US EPA)',
      min: 201,
      max: 300,
      tone: 'very_poor',
    };
  }
  return { standard: 'US_AQI', label: 'Hazardous', labelHi: 'खतरनाक (US EPA)', min: 301, max: null, tone: 'severe' };
}

/**
 * Maps a European AQI value (as reported by Open-Meteo `european_aqi`) to EEA bands.
 */
export function getEuropeanAqiCategory(value: number): AqiCategoryInfo {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`European AQI value must be >= 0. Received: ${value}`);
  }
  if (value <= 20) {
    return { standard: 'EUROPEAN_AQI', label: 'Good', labelHi: 'अच्छा (EU)', min: 0, max: 20, tone: 'good' };
  }
  if (value <= 40) {
    return { standard: 'EUROPEAN_AQI', label: 'Fair', labelHi: 'ठीक (EU)', min: 21, max: 40, tone: 'satisfactory' };
  }
  if (value <= 60) {
    return { standard: 'EUROPEAN_AQI', label: 'Moderate', labelHi: 'मध्यम (EU)', min: 41, max: 60, tone: 'moderate' };
  }
  if (value <= 80) {
    return { standard: 'EUROPEAN_AQI', label: 'Poor', labelHi: 'खराब (EU)', min: 61, max: 80, tone: 'poor' };
  }
  if (value <= 100) {
    return { standard: 'EUROPEAN_AQI', label: 'Very Poor', labelHi: 'बहुत खराब (EU)', min: 81, max: 100, tone: 'very_poor' };
  }
  return {
    standard: 'EUROPEAN_AQI',
    label: 'Extremely Poor',
    labelHi: 'अत्यंत खराब (EU)',
    min: 101,
    max: null,
    tone: 'severe',
  };
}
