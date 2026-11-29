import { describe, expect, it } from 'vitest';
import { createAiChatAqiContext } from '../../src/services/aiAqiContext';
import type { AirQualityReport } from '../../src/types/artech';

const report: AirQualityReport = {
  location: {
    locationId: 'private-provider-id',
    name: 'New Delhi',
    state: 'Delhi',
    district: 'New Delhi',
    subdistrict: 'Chanakya Puri',
    locationSource: 'provider source',
    requestedLatitude: 28.6139,
    requestedLongitude: 77.209,
    gridLatitude: 28.6,
    gridLongitude: 77.2,
    withinIndiaBounds: true,
    sourceType: 'search',
  },
  metadata: {
    source: 'Open-Meteo Air Quality API (Atmospheric Model)',
    dataType: 'model_estimate',
    forecastDataType: 'model_forecast',
    timestamp: '2026-11-29T13:00',
    timezone: 'Asia/Kolkata',
    cpcbStatus: 'unavailable',
    modelDisclosure: 'model disclosure',
    cpcbDisclosure: 'CPCB unavailable',
    dataCompleteness: 'partial',
    reliabilityMessage: null,
  },
  indices: {
    usAqi: {
      standard: 'US_AQI',
      label: 'US AQI',
      value: 72,
      unit: 'USAQI',
      dataType: 'model_estimate',
      category: {
        standard: 'US_AQI',
        label: 'Moderate',
        labelHi: 'मध्यम (US EPA)',
        min: 51,
        max: 100,
        tone: 'satisfactory',
      },
    },
    europeanAqi: {
      standard: 'EUROPEAN_AQI',
      label: 'European AQI',
      value: null,
      unit: 'EAQI',
      dataType: 'model_estimate',
      category: null,
    },
    cpcbAqi: null,
  },
  pollutants: [
    { code: 'pm2_5', label: 'Fine particulate matter', formula: 'PM2.5', value: 12.5, unit: 'µg/m³' },
    { code: 'pm10', label: 'Coarse particulate matter', formula: 'PM10', value: null, unit: 'µg/m³' },
  ],
  hourlyForecast: [
    {
      time: '2026-11-29T13:00',
      pm2_5: 12.5,
      pm10: 18,
      no2: null,
      o3: null,
      so2: null,
      co: null,
      us_aqi: 72,
      us_aqi_pm2_5: null,
      us_aqi_pm10: null,
      european_aqi: null,
      european_aqi_pm2_5: null,
      european_aqi_pm10: null,
    },
  ],
};

describe('createAiChatAqiContext', () => {
  it('creates a minimized snapshot and omits missing readings and identifying coordinates', () => {
    const context = createAiChatAqiContext(report);

    expect(context).not.toBeNull();
    if (!context) throw new Error('Expected a valid AQI snapshot.');
    expect(context).toEqual({
      locationLabel: 'New Delhi',
      indices: {
        usAqi: { value: 72, category: 'Moderate', unit: 'USAQI' },
        europeanAqi: { value: null, category: null, unit: 'EAQI' },
      },
      pollutants: [{ code: 'pm2_5', value: 12.5, unit: 'µg/m³' }],
      timestamp: '2026-11-29T13:00',
      timezone: 'Asia/Kolkata',
      source: 'Open-Meteo Air Quality API (Atmospheric Model)',
      dataType: 'model_estimate',
    });
    expect(JSON.stringify(context)).not.toContain('28.6139');
    expect(JSON.stringify(context)).not.toContain('private-provider-id');
    expect(JSON.stringify(context)).not.toContain('Chanakya Puri');
    expect(JSON.stringify(context)).not.toContain('hourlyForecast');
  });

  it('preserves unavailable indices and allows an empty pollutant list', () => {
    const context = createAiChatAqiContext({
      ...report,
      indices: {
        ...report.indices,
        usAqi: { ...report.indices.usAqi, value: null },
        europeanAqi: { ...report.indices.europeanAqi, value: null },
      },
      pollutants: report.pollutants.map((pollutant) => ({
        ...pollutant,
        value: null,
      })),
    });

    expect(context).not.toBeNull();
    if (!context) throw new Error('Expected a valid AQI snapshot.');
    expect(context.indices.usAqi.value).toBeNull();
    expect(context.indices.europeanAqi.value).toBeNull();
    expect(context.pollutants).toEqual([]);
  });

  it('passes through the dashboard labels for both AQI scales without reclassifying them', () => {
    const context = createAiChatAqiContext({
      ...report,
      indices: {
        ...report.indices,
        usAqi: {
          ...report.indices.usAqi,
          value: 232,
          category: {
            standard: 'US_AQI',
            label: 'Very Unhealthy',
            labelHi: 'बहुत अस्वस्थ (US EPA)',
            min: 201,
            max: 300,
            tone: 'very_poor',
          },
        },
        europeanAqi: {
          ...report.indices.europeanAqi,
          value: 128,
          category: {
            standard: 'EUROPEAN_AQI',
            label: 'Extremely Poor',
            labelHi: 'अत्यंत खराब (EU)',
            min: 101,
            max: null,
            tone: 'severe',
          },
        },
      },
    });

    expect(context?.indices).toEqual({
      usAqi: { value: 232, category: 'Very Unhealthy', unit: 'USAQI' },
      europeanAqi: { value: 128, category: 'Extremely Poor', unit: 'EAQI' },
    });
  });
});
