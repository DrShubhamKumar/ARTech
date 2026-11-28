export type FamilyAgeGroup = 'child' | 'adult' | 'senior';

export type FamilySensitivity = 'respiratory' | 'heart';

export interface FamilyMemberPreference {
  id: string;
  label?: string;
  ageGroup?: FamilyAgeGroup;
  sensitivities?: FamilySensitivity[];
}

export interface FamilyProfile {
  members: FamilyMemberPreference[];
}

export type ProfileStorageMode = 'local' | 'session';

export type AiConsent = 'unset' | 'allow_ai' | 'aqi_only';

export interface IndianLocation {
  id: string;
  name: string;
  originalProviderName?: string | null;
  placeType?: string | null;
  villageOrLocality?: string | null;
  country?: string | null;
  sourceId?: string | null;
  confidence?: number | null;
  searchScore?: number;
  providerRecords?: Array<{
    source: string;
    sourceId: string | null;
    name: string;
    state: string | null;
    district: string | null;
    subdistrict: string | null;
    latitude: number;
    longitude: number;
  }>;
  metadataConflict?: boolean;
  state: string | null;
  district: string | null;
  subdistrict: string | null;
  countryCode: 'IN';
  latitude: number;
  longitude: number;
  timezone: string;
  population: number | null;
  featureCode: string | null;
  source: string;
  attribution: string;
  matchType: 'exact' | 'recovered' | 'similar';
  ambiguous: boolean;
}

export interface CitySearchResponse {
  query: string;
  countryFilter: 'IN';
  exactMatchFound: boolean;
  statusMessage: string | null;
  sources: string[];
  attributions: string[];
  exactMatches: IndianLocation[];
  recoveredMatches?: IndianLocation[];
  similarMatches: IndianLocation[];
  results: IndianLocation[];
}

export interface AqiCategoryInfo {
  standard: 'CPCB_NAQI' | 'US_AQI' | 'EUROPEAN_AQI';
  label: string;
  labelHi: string;
  min: number;
  max: number | null;
  tone: 'good' | 'satisfactory' | 'moderate' | 'poor' | 'very_poor' | 'severe';
}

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
