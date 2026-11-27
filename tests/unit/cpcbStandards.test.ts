// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  CPCB_NAQI_CATEGORIES,
  getCpcbCategory,
  getEuropeanAqiCategory,
  getUsAqiCategory,
} from '../../server/services/cpcbStandards.js';

describe('CPCB National AQI standards & scale isolation', () => {
  it('defines exact 6 CPCB NAQI categories from 0 to 500', () => {
    expect(CPCB_NAQI_CATEGORIES).toHaveLength(6);

    expect(getCpcbCategory(0, 'verified_cpcb').label).toBe('Good');
    expect(getCpcbCategory(50, 'verified_cpcb').label).toBe('Good');
    expect(getCpcbCategory(51, 'verified_cpcb').label).toBe('Satisfactory');
    expect(getCpcbCategory(100, 'verified_cpcb').label).toBe('Satisfactory');
    expect(getCpcbCategory(101, 'verified_cpcb').label).toBe('Moderate');
    expect(getCpcbCategory(200, 'verified_cpcb').label).toBe('Moderate');
    expect(getCpcbCategory(201, 'verified_cpcb').label).toBe('Poor');
    expect(getCpcbCategory(300, 'verified_cpcb').label).toBe('Poor');
    expect(getCpcbCategory(301, 'verified_cpcb').label).toBe('Very Poor');
    expect(getCpcbCategory(400, 'verified_cpcb').label).toBe('Very Poor');
    expect(getCpcbCategory(401, 'verified_cpcb').label).toBe('Severe');
    expect(getCpcbCategory(500, 'verified_cpcb').label).toBe('Severe');
  });

  it('rejects CPCB categorization if source is not verified_cpcb', () => {
    // @ts-expect-error intentionally passing non-verified source to verify runtime guard
    expect(() => getCpcbCategory(85, 'open_meteo')).toThrow(/verified CPCB/i);
  });

  it('keeps US AQI and European AQI categories strictly separated from CPCB', () => {
    const us = getUsAqiCategory(85);
    expect(us.standard).toBe('US_AQI');
    expect(us.label).toBe('Moderate'); // Note: 85 is Moderate in US AQI, unlike CPCB Satisfactory!

    const eu = getEuropeanAqiCategory(85);
    expect(eu.standard).toBe('EUROPEAN_AQI');
    expect(eu.label).toBe('Very Poor');
  });
});
