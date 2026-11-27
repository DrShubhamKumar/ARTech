import { openMeteoAirQualityResponseSchema } from '../schemas/aqiSchemas.js';
import {
  getEuropeanAqiCategory,
  getUsAqiCategory,
  type AqiCategoryInfo,
} from './cpcbStandards.js';
import { UpstreamServiceError, UpstreamTimeoutError } from './geocodingService.js';

export interface PollutantReading {
  code: 'pm2_5' | 'pm10' | 'no2' | 'o3' | 'so2' | 'co';
  label: string;
  formula: string;
  value: number | null;
  unit: string;
}

export interface IndexReading {
  standard: 'US_AQI' | 'EUROPEAN_AQI';
  label: string;
  value: number | null;
  unit: string;
  dataType: 'model_estimate';
  category: AqiCategoryInfo | null;
}

export interface HourlyForecastPoint {
  time: string;
  pm2_5: number | null;
  pm10: number | null;
  no2: number | null;
  o3: number | null;
  so2: number | null;
  co: number | null;
  us_aqi: number | null;
  us_aqi_pm2_5: number | null;
  us_aqi_pm10: number | null;
  european_aqi: number | null;
  european_aqi_pm2_5: number | null;
  european_aqi_pm10: number | null;
}

export interface AirQualityReport {
  location: {
    locationId: string | null;
    name: string;
    state: string | null;
    district: string | null;
    subdistrict: string | null;
    locationSource: string | null;
    requestedLatitude: number;
    requestedLongitude: number;
    gridLatitude: number;
    gridLongitude: number;
    withinIndiaBounds: boolean;
    sourceType: 'search' | 'gps';
  };
  metadata: {
    source: string;
    dataType: 'model_estimate';
    forecastDataType: 'model_forecast';
    timestamp: string | null;
    timezone: string;
    cpcbStatus: 'unavailable';
    modelDisclosure: string;
    cpcbDisclosure: string;
    dataCompleteness: 'complete' | 'partial' | 'unavailable';
    reliabilityMessage: string | null;
  };
  indices: {
    usAqi: IndexReading;
    europeanAqi: IndexReading;
    cpcbAqi: null;
  };
  pollutants: PollutantReading[];
  hourlyForecast: HourlyForecastPoint[];
}

export interface FetchAqiParams {
  lat: number;
  lon: number;
  name: string;
  state?: string;
  district?: string;
  subdistrict?: string;
  locationSource?: string;
  locationId?: string;
  sourceType: 'search' | 'gps';
}

function isWithinIndiaBounds(lat: number, lon: number): boolean {
  return lat >= 6 && lat <= 38.5 && lon >= 68 && lon <= 98;
}

/**
 * Fetches model-based air quality estimates and hourly forecasts from Open-Meteo.
 * Never labels model outputs as CPCB physical station observations.
 */
export async function fetchAirQualityForLocation(
  params: FetchAqiParams,
  fetchFn: typeof fetch = fetch,
): Promise<AirQualityReport> {
  const variables = [
    'pm10',
    'pm2_5',
    'carbon_monoxide',
    'nitrogen_dioxide',
    'sulphur_dioxide',
    'ozone',
    'us_aqi',
    'us_aqi_pm2_5',
    'us_aqi_pm10',
    'european_aqi',
    'european_aqi_pm2_5',
    'european_aqi_pm10',
  ].join(',');

  const url = new URL('https://air-quality-api.open-meteo.com/v1/air-quality');
  url.searchParams.set('latitude', String(params.lat));
  url.searchParams.set('longitude', String(params.lon));
  url.searchParams.set('current', variables);
  url.searchParams.set('hourly', variables);
  url.searchParams.set('forecast_days', '2');
  url.searchParams.set('timezone', 'auto');

  let response: Response;
  try {
    response = await fetchFn(url.toString(), {
      signal: AbortSignal.timeout(8000),
      headers: { Accept: 'application/json' },
    });
  } catch (error) {
    if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
      throw new UpstreamTimeoutError('Air quality data request timed out. Please try again.');
    }
    throw new UpstreamServiceError('Unable to reach the Open-Meteo Air Quality service.');
  }

  if (!response.ok) {
    throw new UpstreamServiceError(`Air quality service returned HTTP ${response.status}.`);
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    throw new UpstreamServiceError('Air quality service returned invalid JSON.');
  }

  const parsed = openMeteoAirQualityResponseSchema.safeParse(json);
  if (!parsed.success) {
    throw new UpstreamServiceError('Air quality service returned an unexpected response structure.');
  }

  const data = parsed.data;
  const current = data.current;
  const units = data.current_units ?? {};
  const ugUnit = units.pm2_5 ?? 'µg/m³';

  const pollutants: PollutantReading[] = [
    { code: 'pm2_5', label: 'Fine Particulate Matter', formula: 'PM2.5', value: current?.pm2_5 ?? null, unit: ugUnit },
    { code: 'pm10', label: 'Coarse Particulate Matter', formula: 'PM10', value: current?.pm10 ?? null, unit: units.pm10 ?? ugUnit },
    { code: 'no2', label: 'Nitrogen Dioxide', formula: 'NO₂', value: current?.nitrogen_dioxide ?? null, unit: units.nitrogen_dioxide ?? ugUnit },
    { code: 'o3', label: 'Ozone', formula: 'O₃', value: current?.ozone ?? null, unit: units.ozone ?? ugUnit },
    { code: 'so2', label: 'Sulphur Dioxide', formula: 'SO₂', value: current?.sulphur_dioxide ?? null, unit: units.sulphur_dioxide ?? ugUnit },
    { code: 'co', label: 'Carbon Monoxide', formula: 'CO', value: current?.carbon_monoxide ?? null, unit: units.carbon_monoxide ?? ugUnit },
  ];

  const usVal = current?.us_aqi ?? null;
  const euVal = current?.european_aqi ?? null;

  const nonNullMetrics =
    pollutants.filter((p) => p.value !== null).length + (usVal !== null ? 1 : 0) + (euVal !== null ? 1 : 0);

  const dataCompleteness: 'complete' | 'partial' | 'unavailable' =
    nonNullMetrics === 0 ? 'unavailable' : nonNullMetrics < 8 ? 'partial' : 'complete';

  const hourly = data.hourly;
  const hourlyForecast: HourlyForecastPoint[] = [];
  if (hourly && hourly.time.length > 0) {
    const startIndex = current?.time
      ? Math.max(
          0,
          hourly.time.findIndex((t) => t >= current.time.slice(0, 13)),
        )
      : 0;
    const endIndex = Math.min(hourly.time.length, startIndex + 24);
    for (let i = startIndex; i < endIndex; i++) {
      hourlyForecast.push({
        time: hourly.time[i],
        pm2_5: hourly.pm2_5?.[i] ?? null,
        pm10: hourly.pm10?.[i] ?? null,
        no2: hourly.nitrogen_dioxide?.[i] ?? null,
        o3: hourly.ozone?.[i] ?? null,
        so2: hourly.sulphur_dioxide?.[i] ?? null,
        co: hourly.carbon_monoxide?.[i] ?? null,
        us_aqi: hourly.us_aqi?.[i] ?? null,
        us_aqi_pm2_5: hourly.us_aqi_pm2_5?.[i] ?? null,
        us_aqi_pm10: hourly.us_aqi_pm10?.[i] ?? null,
        european_aqi: hourly.european_aqi?.[i] ?? null,
        european_aqi_pm2_5: hourly.european_aqi_pm2_5?.[i] ?? null,
        european_aqi_pm10: hourly.european_aqi_pm10?.[i] ?? null,
      });
    }
  }

  const withinIndia = isWithinIndiaBounds(params.lat, params.lon);
  let reliabilityMessage: string | null = null;
  if (dataCompleteness === 'unavailable') {
    reliabilityMessage =
      'Air quality model estimates are unavailable for the requested coordinates at this time.';
  } else if (dataCompleteness === 'partial') {
    reliabilityMessage =
      'Some pollutant or index fields were unavailable from the atmospheric model for this hour.';
  } else if (!withinIndia) {
    reliabilityMessage =
      'These coordinates appear to be outside standard Indian geographical bounds. Results reflect the atmospheric model grid for the requested coordinates.';
  }

  return {
    location: {
      locationId: params.locationId ?? null,
      name: params.name,
      state: params.state ?? null,
      district: params.district ?? null,
      subdistrict: params.subdistrict ?? null,
      locationSource: params.locationSource ?? null,
      requestedLatitude: params.lat,
      requestedLongitude: params.lon,
      gridLatitude: data.latitude,
      gridLongitude: data.longitude,
      withinIndiaBounds: withinIndia,
      sourceType: params.sourceType,
    },
    metadata: {
      source: 'Open-Meteo Air Quality API (Atmospheric Model)',
      dataType: 'model_estimate',
      forecastDataType: 'model_forecast',
      timestamp: current?.time ?? null,
      timezone: data.timezone,
      cpcbStatus: 'unavailable',
      modelDisclosure:
        'Values are grid-level atmospheric model estimates and forecasts, not readings from a nearby physical roadside monitoring station. Pollutant concentrations and AQI index fields are displayed using their Open-Meteo timestamps and units. Open-Meteo averaging or AQI calculation methodology is not independently verified here.',
      cpcbDisclosure:
        'Authoritative CPCB physical monitoring station observation is unavailable (no verified CPCB feed connected). US AQI and European AQI scales are shown separately and are never converted to or labelled as CPCB NAQI.',
      dataCompleteness,
      reliabilityMessage,
    },
    indices: {
      usAqi: {
        standard: 'US_AQI',
        label: 'US AQI (Model Estimate)',
        value: usVal,
        unit: units.us_aqi ?? 'USAQI',
        dataType: 'model_estimate',
        category: usVal !== null ? getUsAqiCategory(usVal) : null,
      },
      europeanAqi: {
        standard: 'EUROPEAN_AQI',
        label: 'European AQI (Model Estimate)',
        value: euVal,
        unit: units.european_aqi ?? 'EAQI',
        dataType: 'model_estimate',
        category: euVal !== null ? getEuropeanAqiCategory(euVal) : null,
      },
      cpcbAqi: null,
    },
    pollutants,
    hourlyForecast,
  };
}
