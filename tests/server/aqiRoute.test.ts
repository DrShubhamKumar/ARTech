// @vitest-environment node
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../../server/app.js';
import { parseEnv } from '../../server/config/env.js';

describe('GET /api/aqi — Open-Meteo model AQI & disclosure route', () => {
  const testConfig = parseEnv({ NODE_ENV: 'test', PORT: '3001' });

  it('returns pollutants, US/European AQI labels, hourly forecast, and CPCB unavailability disclosure', async () => {
    const mockFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          latitude: 12.97,
          longitude: 77.59,
          timezone: 'Asia/Kolkata',
          current_units: {
            pm2_5: 'µg/m³',
            pm10: 'µg/m³',
            nitrogen_dioxide: 'µg/m³',
            ozone: 'µg/m³',
            sulphur_dioxide: 'µg/m³',
            carbon_monoxide: 'µg/m³',
            us_aqi: 'USAQI',
            european_aqi: 'EAQI',
          },
          current: {
            time: '2026-11-27T10:00',
            pm2_5: 38.4,
            pm10: 54.2,
            nitrogen_dioxide: 21.5,
            ozone: 64.0,
            sulphur_dioxide: 8.1,
            carbon_monoxide: 410.0,
            us_aqi: 108,
            us_aqi_pm2_5: 108,
            us_aqi_pm10: 54,
            european_aqi: 44,
            european_aqi_pm2_5: 44,
            european_aqi_pm10: 23,
          },
          hourly: {
            time: ['2026-11-27T10:00', '2026-11-27T11:00'],
            pm2_5: [38.4, 35.1],
            pm10: [54.2, 49.0],
            nitrogen_dioxide: [21.5, 19.2],
            ozone: [64.0, 72.0],
            sulphur_dioxide: [8.1, 7.9],
            carbon_monoxide: [410.0, 390.0],
            us_aqi: [108, 102],
            us_aqi_pm2_5: [108, 102],
            us_aqi_pm10: [54, 49],
            european_aqi: [44, 42],
            european_aqi_pm2_5: [44, 42],
            european_aqi_pm10: [23, 21],
          },
        }),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;

    const app = createApp({ config: testConfig, serveStatic: false, fetchFn: mockFetch });
    const res = await request(app).get(
      '/api/aqi?lat=26.6506888&lon=84.9114654&name=Motihari&state=Bihar&district=East%20Champaran&subdistrict=Motihari&locationSource=OpenStreetMap%20Nominatim&locationId=osm%3A242491597',
    );

    expect(res.status).toBe(200);
    expect(res.body.location).toMatchObject({
      locationId: 'osm:242491597',
      name: 'Motihari',
      state: 'Bihar',
      district: 'East Champaran',
      subdistrict: 'Motihari',
      locationSource: 'OpenStreetMap Nominatim',
      requestedLatitude: 26.6506888,
      requestedLongitude: 84.9114654,
    });
    expect(res.body.metadata.dataType).toBe('model_estimate');
    expect(res.body.metadata.cpcbStatus).toBe('unavailable');
    expect(res.body.metadata.modelDisclosure).toMatch(/model estimates/i);
    expect(res.body.indices.cpcbAqi).toBeNull();
    expect(res.body.indices.usAqi.standard).toBe('US_AQI');
    expect(res.body.indices.usAqi.category.label).toBe('Unhealthy for Sensitive Groups');
    expect(res.body.indices.europeanAqi.standard).toBe('EUROPEAN_AQI');
    expect(res.body.pollutants).toHaveLength(6);
    expect(res.body.hourlyForecast).toHaveLength(2);
    expect(res.body.hourlyForecast[0]).toMatchObject({
      time: '2026-11-27T10:00',
      pm2_5: 38.4,
      pm10: 54.2,
      us_aqi: 108,
      us_aqi_pm2_5: 108,
      us_aqi_pm10: 54,
      european_aqi: 44,
      european_aqi_pm2_5: 44,
      european_aqi_pm10: 23,
    });
  });

  it('discloses unavailable data instead of fabricating zero readings when model values are null', async () => {
    const mockFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          latitude: 34.1,
          longitude: 77.5,
          timezone: 'Asia/Kolkata',
          current: {
            time: '2026-11-27T10:00',
            pm2_5: null,
            pm10: null,
            nitrogen_dioxide: null,
            ozone: null,
            sulphur_dioxide: null,
            carbon_monoxide: null,
            us_aqi: null,
            european_aqi: null,
          },
          hourly: { time: [] },
        }),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;

    const app = createApp({ config: testConfig, serveStatic: false, fetchFn: mockFetch });
    const res = await request(app).get('/api/aqi?lat=34.15&lon=77.57&name=Leh');

    expect(res.status).toBe(200);
    expect(res.body.metadata.dataCompleteness).toBe('unavailable');
    expect(res.body.metadata.reliabilityMessage).toMatch(/unavailable/i);
    expect(res.body.indices.usAqi.value).toBeNull();
  });

  it('coordinate-only request uses Selected Location fallback and never invents city, district, state or locationId', async () => {
    const mockFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          latitude: 26.7,
          longitude: 84.9,
          timezone: 'Asia/Kolkata',
          current: {
            time: '2026-11-27T10:00',
            pm2_5: 52.0,
            pm10: 88.0,
            nitrogen_dioxide: 20.0,
            ozone: 45.0,
            sulphur_dioxide: 6.0,
            carbon_monoxide: 500.0,
            us_aqi: 141,
            european_aqi: 58,
          },
          hourly: { time: [] },
        }),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;

    const app = createApp({ config: testConfig, serveStatic: false, fetchFn: mockFetch });
    const res = await request(app).get('/api/aqi?lat=26.6507&lon=84.9115');

    expect(res.status).toBe(200);
    expect(res.body.location).toMatchObject({
      locationId: null,
      name: 'Selected Location',
      state: null,
      district: null,
      subdistrict: null,
      locationSource: null,
      requestedLatitude: 26.6507,
      requestedLongitude: 84.9115,
    });
  });

  it('validates coordinates and handles upstream timeouts cleanly', async () => {
    const timeoutFetch = vi.fn(async () => {
      const err = new Error('timed out');
      err.name = 'TimeoutError';
      throw err;
    }) as unknown as typeof fetch;

    const app = createApp({ config: testConfig, serveStatic: false, fetchFn: timeoutFetch });

    const badCoords = await request(app).get('/api/aqi?lat=200&lon=77');
    expect(badCoords.status).toBe(400);

    const timeoutRes = await request(app).get('/api/aqi?lat=26.91&lon=75.78&name=Jaipur');
    expect(timeoutRes.status).toBe(504);
  });
});
