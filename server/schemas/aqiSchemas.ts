import { z } from 'zod';

export const cityQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .min(2, 'Search query must be at least 2 characters.')
    .max(80, 'Search query must be 80 characters or fewer.'),
});

export const aqiQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
  name: z.string().trim().min(1).max(120).default('Selected Location'),
  state: z.string().trim().max(120).optional(),
  district: z.string().trim().max(120).optional(),
  subdistrict: z.string().trim().max(120).optional(),
  locationSource: z.string().trim().max(160).optional(),
  locationId: z.string().trim().max(120).optional(),
  sourceType: z.enum(['search', 'gps']).default('search'),
});

export const openMeteoGeocodingResponseSchema = z.object({
  results: z
    .array(
      z.object({
        id: z.number(),
        name: z.string(),
        latitude: z.number(),
        longitude: z.number(),
        feature_code: z.string().optional(),
        country_code: z.string().optional(),
        country: z.string().optional(),
        admin1: z.string().optional(),
        admin2: z.string().optional(),
        admin3: z.string().optional(),
        timezone: z.string().optional(),
        population: z.number().optional(),
      }),
    )
    .optional(),
});

export const nominatimGeocodingResponseSchema = z.array(
  z.object({
    place_id: z.number(),
    licence: z.string().optional(),
    lat: z.string(),
    lon: z.string(),
    category: z.string().optional(),
    type: z.string().optional(),
    addresstype: z.string().optional(),
    name: z.string().optional(),
    display_name: z.string(),
    importance: z.number().optional(),
    address: z
      .object({
        city: z.string().optional(),
        town: z.string().optional(),
        village: z.string().optional(),
        municipality: z.string().optional(),
        suburb: z.string().optional(),
        county: z.string().optional(),
        state_district: z.string().optional(),
        state: z.string().optional(),
        country_code: z.string().optional(),
      })
      .optional(),
  }),
);

export const geoapifyGeocodingResponseSchema = z.object({
  features: z
    .array(
      z.object({
        properties: z.object({
          place_id: z.string().optional(),
          name: z.string().optional(),
          formatted: z.string().optional(),
          country_code: z.string().optional(),
          country: z.string().optional(),
          state: z.string().optional(),
          district: z.string().optional(),
          county: z.string().optional(),
          city: z.string().optional(),
          town: z.string().optional(),
          village: z.string().optional(),
          suburb: z.string().optional(),
          municipality: z.string().optional(),
          state_district: z.string().optional(),
          result_type: z.string().optional(),
          rank: z.object({ confidence: z.number().optional() }).optional(),
        }),
        geometry: z
          .object({
            coordinates: z.tuple([z.number(), z.number()]).optional(),
          })
          .optional(),
      }),
    )
    .optional(),
});

export const openMeteoAirQualityResponseSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string().default('Asia/Kolkata'),
  timezone_abbreviation: z.string().optional(),
  current_units: z.record(z.string(), z.string()).optional(),
  current: z
    .object({
      time: z.string(),
      pm10: z.number().nullable().optional(),
      pm2_5: z.number().nullable().optional(),
      carbon_monoxide: z.number().nullable().optional(),
      nitrogen_dioxide: z.number().nullable().optional(),
      sulphur_dioxide: z.number().nullable().optional(),
      ozone: z.number().nullable().optional(),
      us_aqi: z.number().nullable().optional(),
      us_aqi_pm2_5: z.number().nullable().optional(),
      us_aqi_pm10: z.number().nullable().optional(),
      european_aqi: z.number().nullable().optional(),
      european_aqi_pm2_5: z.number().nullable().optional(),
      european_aqi_pm10: z.number().nullable().optional(),
    })
    .optional(),
  hourly_units: z.record(z.string(), z.string()).optional(),
  hourly: z
    .object({
      time: z.array(z.string()),
      pm10: z.array(z.number().nullable()).optional(),
      pm2_5: z.array(z.number().nullable()).optional(),
      carbon_monoxide: z.array(z.number().nullable()).optional(),
      nitrogen_dioxide: z.array(z.number().nullable()).optional(),
      sulphur_dioxide: z.array(z.number().nullable()).optional(),
      ozone: z.array(z.number().nullable()).optional(),
      us_aqi: z.array(z.number().nullable()).optional(),
      us_aqi_pm2_5: z.array(z.number().nullable()).optional(),
      us_aqi_pm10: z.array(z.number().nullable()).optional(),
      european_aqi: z.array(z.number().nullable()).optional(),
      european_aqi_pm2_5: z.array(z.number().nullable()).optional(),
      european_aqi_pm10: z.array(z.number().nullable()).optional(),
    })
    .optional(),
});
