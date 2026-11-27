// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { TRANSPORT_EMISSION_FACTORS } from '../../src/data/emissionFactors.js';

describe('Primary-source verified transport emission factors', () => {
  it('documents primary source title, publisher, URL, page/table, unit and assumptions for all supported modes', () => {
    const supported = TRANSPORT_EMISSION_FACTORS.filter((item) => item.supported);
    expect(supported.length).toBeGreaterThan(0);

    for (const entry of supported) {
      expect(entry.sourceTitle.length).toBeGreaterThan(5);
      expect(entry.sourceUrl).toMatch(/^https:\/\//);
      expect(entry.pageAndTable.length).toBeGreaterThan(2);
      expect(entry.assumptions.length).toBeGreaterThan(10);
      expect(['kg_co2_per_vehicle_km', 'kg_co2_per_passenger_km']).toContain(entry.unit);
    }
  });

  it('keeps vehicle-km and passenger-km units explicitly separated', () => {
    const car = TRANSPORT_EMISSION_FACTORS.find((e) => e.id === 'car_hatchback_petrol_lt1400');
    const bus = TRANSPORT_EMISSION_FACTORS.find((e) => e.id === 'bus_intracity_srtu');

    expect(car?.supported).toBe(true);
    expect(bus?.supported).toBe(true);
    if (car?.supported && bus?.supported) {
      expect(car.unit).toBe('kg_co2_per_vehicle_km');
      expect(bus.unit).toBe('kg_co2_per_passenger_km');
      expect(car.factor).toBe(0.13);
      expect(bus.factor).toBe(0.015161);
    }
  });

  it('marks unverified modes (metro, suburban rail, EVs) explicitly unsupported', () => {
    const unsupportedModes = TRANSPORT_EMISSION_FACTORS.filter((item) => !item.supported).map(
      (item) => item.mode,
    );
    expect(unsupportedModes).toEqual(
      expect.arrayContaining(['metro_rail', 'suburban_rail', 'electric_car', 'electric_two_wheeler']),
    );
  });
});
