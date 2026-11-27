import type { AirQualityReport, CitySearchResponse } from '../types/artech';

async function parseJsonOrThrow<T>(response: Response): Promise<T> {
  const text = await response.text();
  let data: unknown;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    throw new Error(`Server returned invalid response (HTTP ${response.status})`);
  }

  if (!response.ok) {
    const errorMsg =
      typeof data === 'object' &&
      data !== null &&
      'error' in data &&
      typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed (HTTP ${response.status})`;
    throw new Error(errorMsg);
  }

  return data as T;
}

export async function searchIndianCities(query: string): Promise<CitySearchResponse> {
  const url = `/api/cities?q=${encodeURIComponent(query.trim())}`;
  const response = await fetch(url);
  return parseJsonOrThrow<CitySearchResponse>(response);
}

export async function fetchAirQuality(params: {
  lat: number;
  lon: number;
  name: string;
  state?: string | null;
  district?: string | null;
  subdistrict?: string | null;
  locationSource?: string | null;
  locationId?: string | null;
  sourceType: 'search' | 'gps';
}): Promise<AirQualityReport> {
  const searchParams = new URLSearchParams({
    lat: String(params.lat),
    lon: String(params.lon),
    name: params.name,
    sourceType: params.sourceType,
  });
  if (params.state) searchParams.set('state', params.state);
  if (params.district) searchParams.set('district', params.district);
  if (params.subdistrict) searchParams.set('subdistrict', params.subdistrict);
  if (params.locationSource) searchParams.set('locationSource', params.locationSource);
  if (params.locationId) searchParams.set('locationId', params.locationId);

  const response = await fetch(`/api/aqi?${searchParams.toString()}`);
  return parseJsonOrThrow<AirQualityReport>(response);
}
