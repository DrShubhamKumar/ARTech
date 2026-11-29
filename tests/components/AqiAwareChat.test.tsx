import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/App';
import type { AirQualityReport } from '../../src/types/artech';

const CONSENT_KEY = 'artech:ai-consent';
const PAGE_KEY = 'artech:page';
const CONVERSATION_KEY = 'artech:ai-conversations';
const CITY_SEARCH_RESPONSE = {
  query: 'New Delhi',
  countryFilter: 'IN',
  exactMatchFound: true,
  statusMessage: null,
  sources: ['Open-Meteo Geocoding API (GeoNames)'],
  attributions: [],
  exactMatches: [
    {
      id: 'om:1261481',
      name: 'New Delhi',
      state: 'Delhi',
      district: 'New Delhi',
      subdistrict: 'Chanakya Puri',
      countryCode: 'IN',
      latitude: 28.6139,
      longitude: 77.209,
      timezone: 'Asia/Kolkata',
      population: 0,
      featureCode: 'PPLC',
      source: 'Open-Meteo Geocoding API (GeoNames)',
      attribution: 'Open-Meteo',
      matchType: 'exact',
      ambiguous: false,
    },
  ],
  similarMatches: [],
  results: [],
};

function makeReport(): AirQualityReport {
  return {
    location: {
      locationId: 'private-id',
      name: 'New Delhi',
      state: 'Delhi',
      district: 'New Delhi',
      subdistrict: 'Chanakya Puri',
      locationSource: 'Open-Meteo',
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
      modelDisclosure: 'Model estimates, not physical monitoring station readings.',
      cpcbDisclosure: 'CPCB unavailable.',
      dataCompleteness: 'partial',
      reliabilityMessage: null,
    },
    indices: {
      usAqi: {
        standard: 'US_AQI',
        label: 'US AQI',
        value: 88,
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
        value: 39,
        unit: 'EAQI',
        dataType: 'model_estimate',
        category: {
          standard: 'EUROPEAN_AQI',
          label: 'Fair',
          labelHi: 'ठीक (EU)',
          min: 21,
          max: 40,
          tone: 'satisfactory',
        },
      },
      cpcbAqi: null,
    },
    pollutants: [
      { code: 'pm2_5', label: 'Fine particulate matter', formula: 'PM2.5', value: 17.4, unit: 'µg/m³' },
      { code: 'pm10', label: 'Coarse particulate matter', formula: 'PM10', value: 25.1, unit: 'µg/m³' },
      { code: 'no2', label: 'Nitrogen dioxide', formula: 'NO₂', value: null, unit: 'µg/m³' },
      { code: 'o3', label: 'Ozone', formula: 'O₃', value: null, unit: 'µg/m³' },
      { code: 'so2', label: 'Sulphur dioxide', formula: 'SO₂', value: null, unit: 'µg/m³' },
      { code: 'co', label: 'Carbon monoxide', formula: 'CO', value: null, unit: 'µg/m³' },
    ],
    hourlyForecast: [],
  };
}

function mockAppRequests() {
  const requestUrls: string[] = [];
  const chatBodies: Record<string, unknown>[] = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = String(input);
    requestUrls.push(url);
    if (url.startsWith('/api/cities')) {
      return new Response(JSON.stringify(CITY_SEARCH_RESPONSE), { status: 200 });
    }
    if (url.startsWith('/api/aqi')) {
      return new Response(JSON.stringify(makeReport()), { status: 200 });
    }
    if (url === '/api/ai/chat') {
      chatBodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
      return new Response(JSON.stringify({ reply: 'AQI response.' }), { status: 200 });
    }
    return new Response('{}', { status: 404 });
  });
  return { requestUrls, chatBodies };
}

async function askFromAssistant() {
  fireEvent.click(screen.getByRole('button', { name: 'AI Assistant' }));
  fireEvent.change(screen.getByLabelText('Your question'), {
    target: { value: 'Explain these AQI values.' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  await screen.findByText('AQI response.');
}

beforeEach(() => {
  window.localStorage.removeItem(CONSENT_KEY);
  window.localStorage.removeItem(CONVERSATION_KEY);
  window.localStorage.removeItem('artech:ai-active-workspace');
  window.sessionStorage.removeItem(PAGE_KEY);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.localStorage.removeItem(CONSENT_KEY);
  window.localStorage.removeItem(CONVERSATION_KEY);
  window.localStorage.removeItem('artech:ai-active-workspace');
  window.sessionStorage.removeItem(PAGE_KEY);
});

describe('AQI-aware AI Chat', () => {
  it('shares one minimized dashboard snapshot only with explicit AQI-only consent', async () => {
    window.localStorage.setItem(CONSENT_KEY, JSON.stringify('aqi_only'));
    const { requestUrls, chatBodies } = mockAppRequests();
    render(<App />);

    await waitFor(() => {
      expect(requestUrls.filter((url) => url.startsWith('/api/aqi'))).toHaveLength(1);
    });
    await askFromAssistant();

    expect(chatBodies).toEqual([
      {
        message: 'Explain these AQI values.',
        language: 'en',
        aqiContext: {
          locationLabel: 'New Delhi',
          indices: {
            usAqi: { value: 88, category: 'Moderate', unit: 'USAQI' },
            europeanAqi: { value: 39, category: 'Fair', unit: 'EAQI' },
          },
          pollutants: [
            { code: 'pm2_5', value: 17.4, unit: 'µg/m³' },
            { code: 'pm10', value: 25.1, unit: 'µg/m³' },
          ],
          timestamp: '2026-11-29T13:00',
          timezone: 'Asia/Kolkata',
          source: 'Open-Meteo Air Quality API (Atmospheric Model)',
          dataType: 'model_estimate',
        },
      },
    ]);
    expect(requestUrls.filter((url) => url.startsWith('/api/aqi'))).toHaveLength(1);
    expect(JSON.stringify(chatBodies)).not.toContain('28.6139');
    expect(JSON.stringify(chatBodies)).not.toContain('private-id');
    expect(JSON.stringify(chatBodies)).not.toContain('Chanakya Puri');
    expect(JSON.stringify(chatBodies)).not.toContain('hourlyForecast');
  });

  it('uses the AQI-only choice made in the existing consent dialog', async () => {
    const { requestUrls, chatBodies } = mockAppRequests();
    render(<App />);

    await waitFor(() => {
      expect(requestUrls.filter((url) => url.startsWith('/api/aqi'))).toHaveLength(1);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Family Profile' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Choose consent' }));
    fireEvent.click(
      screen.getByRole('button', { name: 'Use AQI-Only (No Profile Shared)' }),
    );
    expect(window.localStorage.getItem(CONSENT_KEY)).toBe(
      JSON.stringify('aqi_only'),
    );

    await askFromAssistant();

    expect(chatBodies[0]).toHaveProperty('aqiContext');
    expect(requestUrls.filter((url) => url.startsWith('/api/aqi'))).toHaveLength(1);
  });

  it.each([
    ['no saved consent', null],
    ['unset consent', 'unset'],
    ['general AI consent', 'allow_ai'],
  ])('does not send AQI context with %s', async (_label, consent) => {
    if (consent) window.localStorage.setItem(CONSENT_KEY, JSON.stringify(consent));
    const { requestUrls, chatBodies } = mockAppRequests();
    render(<App />);

    await waitFor(() => {
      expect(requestUrls.filter((url) => url.startsWith('/api/aqi'))).toHaveLength(1);
    });
    await askFromAssistant();

    expect(chatBodies).toEqual([
      { message: 'Explain these AQI values.', language: 'en' },
    ]);
    expect(requestUrls.filter((url) => url.startsWith('/api/aqi'))).toHaveLength(1);
  });
});
