import {
  geoapifyGeocodingResponseSchema,
  nominatimGeocodingResponseSchema,
  openMeteoGeocodingResponseSchema,
} from '../schemas/aqiSchemas.js';

export interface IndianLocation {
  id: string;
  name: string;
  originalProviderName: string | null;
  placeType: string | null;
  villageOrLocality: string | null;
  country: 'India';
  sourceId: string | null;
  confidence: number | null;
  providerRecords: Array<{
    source: string;
    sourceId: string | null;
    name: string;
    state: string | null;
    district: string | null;
    subdistrict: string | null;
    latitude: number;
    longitude: number;
  }>;
  metadataConflict: boolean;
  searchScore: number;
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

export interface CitySearchResult {
  query: string;
  countryFilter: 'IN';
  exactMatchFound: boolean;
  statusMessage: string | null;
  sources: string[];
  attributions: string[];
  exactMatches: IndianLocation[];
  recoveredMatches: IndianLocation[];
  similarMatches: IndianLocation[];
  results: IndianLocation[];
}

export class UpstreamTimeoutError extends Error {
  status = 504;
}

export class UpstreamServiceError extends Error {
  status = 502;
}

const OPEN_METEO_SOURCE = 'Open-Meteo Geocoding API (GeoNames)';
const OPEN_METEO_ATTR = 'Geocoding data via Open-Meteo / GeoNames (https://open-meteo.com/)';

const NOMINATIM_SOURCE = 'OpenStreetMap Nominatim';
const NOMINATIM_ATTR = 'Data © OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright)';
const NOMINATIM_USER_AGENT = 'ARTech-UrbanAirQualityAssistant/0.1 (PromptWars-Challenge-06)';
const GEOAPIFY_SOURCE = 'Geoapify Geocoding API';
const GEOAPIFY_ATTR = 'Geoapify data © Geoapify; underlying © OpenStreetMap contributors';

const EXACT_ADMIN_FEATURE_CODES = new Set(['PPLC', 'PPLA', 'PPLA2', 'PPLA3', 'PPLA4']);
const NOMINATIM_URBAN_ADDRESSTYPES = new Set(['city', 'town', 'municipality']);
const MIN_POPULATION_FOR_PPL_EXACT = 10_000;

const CACHE_TTL_MS = 15 * 60 * 1000;
const NOMINATIM_MIN_INTERVAL_MS = 1100;

const searchCache = new Map<string, { expiresAt: number; payload: CitySearchResult }>();
let lastNominatimCallMs = 0;

/** Clears in-memory geocoding cache (intended for unit tests). */
export function clearGeocodingCache(): void {
  searchCache.clear();
  lastNominatimCallMs = 0;
}

function normalizePlaceName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[’'`.]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshteinDistance(a: string, b: string): number {
  const left = normalizePlaceName(a);
  const right = normalizePlaceName(b);
  if (!left) return right.length;
  if (!right) return left.length;
  const previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i++) {
    let diagonal = previous[0];
    previous[0] = i;
    for (let j = 1; j <= right.length; j++) {
      const above = previous[j];
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      previous[j] = Math.min(previous[j] + 1, previous[j - 1] + 1, diagonal + cost);
      diagonal = above;
    }
  }
  return previous[right.length];
}

function similarity(a: string, b: string): number {
  const left = normalizePlaceName(a);
  const right = normalizePlaceName(b);
  if (!left || !right) return 0;
  if (left === right) return 1;
  const distance = levenshteinDistance(left, right);
  return 1 - distance / Math.max(left.length, right.length);
}

function tokenSimilarity(a: string, b: string): number {
  const left = new Set(normalizePlaceName(a).split(' ').filter(Boolean));
  const right = new Set(normalizePlaceName(b).split(' ').filter(Boolean));
  if (left.size === 0 || right.size === 0) return 0;
  let intersection = 0;
  for (const token of left) if (right.has(token)) intersection++;
  return intersection / Math.max(left.size, right.size);
}

function alternativeQueryVariants(primaryQuery: string): string[] {
  const normalized = normalizePlaceName(primaryQuery);
  const variants: string[] = [];
  const repeatCandidates = [
    ...new Set([
      ...['f', 'l', 'm', 'n', 'r', 's', 't', 'z'].filter((character) => normalized.includes(character)),
      ...normalized.split('').filter((character) => /[a-z]/.test(character)),
    ]),
  ];
  for (const repeated of repeatCandidates) {
    for (let i = 0; i <= normalized.length; i++) {
      if (i > 0 && normalized[i - 1] === repeated) continue;
      variants.push(normalized.slice(0, i) + repeated + normalized.slice(i));
    }
  }
  for (let i = 0; i < normalized.length; i++) {
    variants.push(normalized.slice(0, i) + normalized.slice(i + 1));
    if (i > 0 && normalized[i - 1] === normalized[i]) {
      variants.push(normalized.slice(0, i - 1) + normalized.slice(i));
    }
  }
  for (let i = 0; i < normalized.length - 1; i++) {
    variants.push(normalized.slice(0, i) + normalized[i + 1] + normalized[i] + normalized.slice(i + 2));
  }
  return [...new Set(variants)]
    .filter((variant) => normalizePlaceName(variant) !== normalized)
    .slice(0, 16);
}

function featureCodeRank(code: string | null | undefined): number {
  switch (code) {
    case 'PPLC':
    case 'place:city':
      return 100;
    case 'PPLA':
      return 95;
    case 'PPLA2':
    case 'place:town':
      return 85;
    case 'PPLA3':
    case 'place:municipality':
      return 75;
    case 'PPLA4':
      return 65;
    case 'PPL':
      return 20;
    default:
      return 10;
  }
}

function isAuthoritativeOpenMeteoMatch(
  queryPrimary: string,
  itemName: string,
  featureCode?: string,
  population?: number,
): boolean {
  if (normalizePlaceName(itemName) !== normalizePlaceName(queryPrimary)) {
    return false;
  }
  if (featureCode && EXACT_ADMIN_FEATURE_CODES.has(featureCode)) {
    return true;
  }
  return featureCode === 'PPL' && typeof population === 'number' && population >= MIN_POPULATION_FOR_PPL_EXACT;
}

function isAuthoritativeNominatimMatch(
  queryPrimary: string,
  itemName: string,
  addresstype?: string,
  category?: string,
): boolean {
  if (normalizePlaceName(itemName) !== normalizePlaceName(queryPrimary)) {
    return false;
  }
  if (!addresstype || !NOMINATIM_URBAN_ADDRESSTYPES.has(addresstype)) {
    return false;
  }
  return category === 'place' || category === 'boundary';
}

async function fetchJsonWithTimeout(
  url: string,
  fetchFn: typeof fetch,
  headers: Record<string, string>,
  serviceName: string,
): Promise<unknown> {
  let response: Response;
  try {
    response = await fetchFn(url, {
      signal: AbortSignal.timeout(8000),
      headers,
    });
  } catch (error) {
    if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
      throw new UpstreamTimeoutError(`${serviceName} request timed out. Please try again.`);
    }
    throw new UpstreamServiceError(`Unable to reach ${serviceName}.`);
  }

  if (!response.ok) {
    throw new UpstreamServiceError(`${serviceName} returned HTTP ${response.status}.`);
  }

  try {
    return await response.json();
  } catch {
    throw new UpstreamServiceError(`${serviceName} returned invalid JSON.`);
  }
}

async function queryNominatimIndia(
  query: string,
  fetchFn: typeof fetch,
  applyThrottle: boolean,
): Promise<IndianLocation[]> {
  if (applyThrottle) {
    const elapsed = Date.now() - lastNominatimCallMs;
    if (elapsed < NOMINATIM_MIN_INTERVAL_MS) {
      await new Promise((resolve) => setTimeout(resolve, NOMINATIM_MIN_INTERVAL_MS - elapsed));
    }
    lastNominatimCallMs = Date.now();
  }

  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('q', query);
  url.searchParams.set('countrycodes', 'in');
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('addressdetails', '1');
  url.searchParams.set('limit', '8');

  const json = await fetchJsonWithTimeout(
    url.toString(),
    fetchFn,
    {
      Accept: 'application/json',
      'User-Agent': NOMINATIM_USER_AGENT,
    },
    'OpenStreetMap Nominatim',
  );

  const parsed = nominatimGeocodingResponseSchema.safeParse(json);
  if (!parsed.success) {
    throw new UpstreamServiceError('OpenStreetMap Nominatim returned an unexpected response shape.');
  }

  const primaryQuery = query.split(',')[0]?.trim() || query;

  return parsed.data
    .filter((item) => (item.address?.country_code ?? '').toLowerCase() === 'in')
    .map((item): IndianLocation | null => {
      const lat = Number(item.lat);
      const lon = Number(item.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;

      const resolvedName =
        item.name?.trim() ||
        item.address?.city ||
        item.address?.town ||
        item.address?.village ||
        item.display_name.split(',')[0]?.trim() ||
        primaryQuery;

      const district = item.address?.state_district ?? item.address?.county ?? null;
      const subdistrict =
        item.address?.county && item.address.county !== district
          ? item.address.county
          : item.address?.suburb ?? null;

      const isExact = isAuthoritativeNominatimMatch(
        primaryQuery,
        resolvedName,
        item.addresstype,
        item.category,
      );

      const featureCode = item.category && item.type ? `${item.category}:${item.type}` : item.addresstype ?? null;

      return {
        id: `osm:${item.place_id}`,
        name: resolvedName,
        originalProviderName: item.name ?? resolvedName,
        placeType: item.addresstype ?? item.type ?? null,
        villageOrLocality:
          item.address?.village ??
          item.address?.suburb ??
          item.address?.town ??
          item.address?.city ??
          null,
        country: 'India',
        sourceId: String(item.place_id),
        confidence: typeof item.importance === 'number' ? item.importance : null,
        providerRecords: [{
          source: NOMINATIM_SOURCE,
          sourceId: String(item.place_id),
          name: resolvedName,
          state: item.address?.state ?? null,
          district,
          subdistrict,
          latitude: lat,
          longitude: lon,
        }],
        metadataConflict: false,
        searchScore: 0,
        state: item.address?.state ?? null,
        district,
        subdistrict,
        countryCode: 'IN',
        latitude: lat,
        longitude: lon,
        timezone: 'Asia/Kolkata',
        population: null,
        featureCode,
        source: NOMINATIM_SOURCE,
        attribution: NOMINATIM_ATTR,
        matchType: isExact ? 'exact' : 'similar',
        ambiguous: false,
      };
    })
    .filter((item): item is IndianLocation => item !== null);
}

async function queryGeoapifyIndia(
  query: string,
  apiKey: string,
  fetchFn: typeof fetch,
): Promise<IndianLocation[]> {
  const url = new URL('https://api.geoapify.com/v1/geocode/autocomplete');
  url.searchParams.set('text', query);
  url.searchParams.set('filter', 'countrycode:in');
  url.searchParams.set('bias', 'countrycode:in');
  url.searchParams.set('lang', 'en');
  url.searchParams.set('limit', '10');
  url.searchParams.set('format', 'json');
  url.searchParams.set('apiKey', apiKey);

  const json = await fetchJsonWithTimeout(
    url.toString(),
    fetchFn,
    { Accept: 'application/json' },
    'Geoapify Geocoding',
  );
  const parsed = geoapifyGeocodingResponseSchema.safeParse(json);
  if (!parsed.success) {
    throw new UpstreamServiceError('Geoapify returned an unexpected response shape.');
  }

  return (parsed.data.features ?? [])
    .map((feature): IndianLocation | null => {
      const properties = feature.properties;
      const coordinates = feature.geometry?.coordinates;
      if (!coordinates || properties.country_code?.toLowerCase() !== 'in') return null;
      const [lon, lat] = coordinates;
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
      const name =
        properties.name ??
        properties.city ??
        properties.town ??
        properties.village ??
        properties.formatted?.split(',')[0]?.trim() ??
        query;
      const district =
        properties.district ??
        properties.state_district ??
        properties.county ??
        null;
      const subdistrict =
        properties.suburb ??
        properties.municipality ??
        null;
      const sourceId = properties.place_id ?? null;
      return {
        id: `geoapify:${sourceId ?? `${lat}:${lon}:${normalizePlaceName(name)}`}`,
        name,
        originalProviderName: properties.name ?? name,
        placeType: properties.result_type ?? null,
        villageOrLocality:
          properties.village ??
          properties.suburb ??
          properties.town ??
          properties.city ??
          null,
        country: 'India',
        sourceId,
        confidence: properties.rank?.confidence ?? null,
        providerRecords: [{
          source: GEOAPIFY_SOURCE,
          sourceId,
          name,
          state: properties.state ?? null,
          district,
          subdistrict,
          latitude: lat,
          longitude: lon,
        }],
        metadataConflict: false,
        searchScore: 0,
        state: properties.state ?? null,
        district,
        subdistrict,
        countryCode: 'IN',
        latitude: lat,
        longitude: lon,
        timezone: 'Asia/Kolkata',
        population: null,
        featureCode: properties.result_type ?? null,
        source: GEOAPIFY_SOURCE,
        attribution: GEOAPIFY_ATTR,
        matchType: 'similar',
        ambiguous: false,
      };
    })
    .filter((item): item is IndianLocation => item !== null);
}

function rankAndClassifyCandidates(
  query: string,
  candidates: IndianLocation[],
): { exactMatches: IndianLocation[]; recoveredMatches: IndianLocation[]; similarMatches: IndianLocation[] } {
  const primary = query.split(',')[0]?.trim() || query;
  const contextParts = query.split(',').slice(1).map(normalizePlaceName).filter(Boolean);

  for (const loc of candidates) {
    const nameSimilarity = similarity(primary, loc.name);
    const tokenSimilarityScore = tokenSimilarity(primary, loc.name);
    const normalizedExact = normalizePlaceName(primary) === normalizePlaceName(loc.name);
    const prefix =
      normalizePlaceName(loc.name).startsWith(normalizePlaceName(primary)) ||
      normalizePlaceName(primary).startsWith(normalizePlaceName(loc.name));
    const typeRank = featureCodeRank(loc.featureCode);
    let contextScore = 0;
    let contextMatched = contextParts.length === 0;
    for (const context of contextParts) {
      const administrative = [loc.state, loc.district, loc.subdistrict]
        .filter((value): value is string => Boolean(value))
        .map(normalizePlaceName);
      if (administrative.some((value) => value.includes(context) || context.includes(value))) {
        contextScore += 30;
        contextMatched = true;
      }
    }

    const providerConfidence =
      loc.confidence !== null ? Math.max(0, Math.min(1, loc.confidence)) * 15 : 0;
    const populationScore = loc.population ? Math.min(15, Math.log10(loc.population + 1)) : 0;
    const placeScore = Math.min(25, typeRank / 4);
    let score =
      (normalizedExact ? 70 : nameSimilarity * 45) +
      tokenSimilarityScore * 15 +
      (prefix ? 10 : 0) +
      contextScore +
      providerConfidence +
      placeScore +
      populationScore;

    const isExplicitAdminExact =
      (normalizedExact || alternativeQueryVariants(primary).some((variant) =>
        normalizePlaceName(variant) === normalizePlaceName(loc.name),
      )) &&
      (loc.featureCode === 'PPLC' ||
        loc.featureCode === 'PPLA' ||
        loc.featureCode === 'PPLA2' ||
        loc.featureCode === 'place:city' ||
        loc.featureCode === 'city' ||
        loc.featureCode === 'town');
    const isVillageOrTownExact =
      (normalizedExact || alternativeQueryVariants(primary).some((variant) =>
        normalizePlaceName(variant) === normalizePlaceName(loc.name),
      )) &&
      (loc.featureCode === 'place:village' ||
        loc.featureCode === 'place:town' ||
        loc.placeType === 'village' ||
        loc.placeType === 'town');
    const isIncompletePrefix =
      !normalizedExact &&
      normalizePlaceName(loc.name).startsWith(normalizePlaceName(primary)) &&
      normalizePlaceName(loc.name).length - normalizePlaceName(primary).length <= 2 &&
      (loc.featureCode === 'PPLC' || loc.featureCode === 'PPLA' ||
        loc.featureCode === 'PPLA2');

    const recoveryVariant = !normalizedExact
      ? alternativeQueryVariants(primary).find((variant) =>
        normalizePlaceName(variant) === normalizePlaceName(loc.name),
        )
      : undefined;
    const recovered =
      Boolean(recoveryVariant) &&
      nameSimilarity >= 0.88 &&
      (isExplicitAdminExact || isVillageOrTownExact ||
        (loc.featureCode === 'PPL' && (loc.population ?? 0) >= MIN_POPULATION_FOR_PPL_EXACT));

    loc.searchScore = Math.round(score);
    loc.matchType =
      contextMatched && isIncompletePrefix
        ? 'recovered'
        : contextMatched && normalizedExact &&
      (isExplicitAdminExact || isVillageOrTownExact ||
        (loc.featureCode === 'PPL' && (loc.population ?? 0) >= MIN_POPULATION_FOR_PPL_EXACT))
        ? 'exact'
        : recovered
        ? 'recovered'
        : 'similar';

    if (loc.matchType === 'similar' && score < 55) {
      loc.matchType = 'similar';
    }
  }

  const exactMatches = candidates
    .filter((loc) => loc.matchType === 'exact')
    .sort((a, b) => b.searchScore - a.searchScore)
    .slice(0, 8);
  const recoveredMatches = candidates
    .filter((loc) => loc.matchType === 'recovered')
    .sort((a, b) => b.searchScore - a.searchScore)
    .slice(0, 3);
  const similarMatches = candidates
    .filter((loc) => loc.matchType === 'similar')
    .filter((loc) => {
      const nameSimilarity = similarity(primary, loc.name);
      const normalizedPrefix =
        normalizePlaceName(loc.name).startsWith(normalizePlaceName(primary)) ||
        normalizePlaceName(primary).startsWith(normalizePlaceName(loc.name));
      const singleTokenPrefix =
        normalizedPrefix &&
        normalizePlaceName(primary).split(' ').length === 1 &&
        normalizePlaceName(loc.name).split(' ').length === 1 &&
        Math.abs(normalizePlaceName(loc.name).length - normalizePlaceName(primary).length) <= 2;
      return (nameSimilarity >= 0.78 || singleTokenPrefix) &&
        loc.searchScore >= 35 &&
        normalizePlaceName(primary).length >= 5 &&
        (loc.state || loc.district);
    })
    .sort((a, b) => b.searchScore - a.searchScore)
    .slice(0, 3);

  if (exactMatches.length > 1) {
    for (const loc of exactMatches) loc.ambiguous = true;
  }
  return { exactMatches, recoveredMatches, similarMatches };
}

/**
 * Searches Indian locations using Open-Meteo Geocoding API (countryCode=IN),
 * cross-checking OpenStreetMap Nominatim when no authoritative urban/administrative
 * match is returned by Open-Meteo. Never substitutes similar-name settlements as exact matches.
 */
export async function searchIndianLocations(
  query: string,
  fetchFn: typeof fetch = fetch,
  options: { useCache?: boolean; geoapifyApiKey?: string } = {},
): Promise<CitySearchResult> {
  const trimmedQuery = query.trim();
  const primaryQuery = trimmedQuery.split(',')[0]?.trim() || trimmedQuery;
  const cacheKey = normalizePlaceName(trimmedQuery);
  const usingDefaultFetch = fetchFn === fetch;
  const useCache = options.useCache ?? usingDefaultFetch;

  if (useCache) {
    const cached = searchCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.payload;
    }
  }

  const omUrl = new URL('https://geocoding-api.open-meteo.com/v1/search');
  omUrl.searchParams.set('name', trimmedQuery);
  omUrl.searchParams.set('count', '10');
  omUrl.searchParams.set('countryCode', 'IN');
  omUrl.searchParams.set('language', 'en');
  omUrl.searchParams.set('format', 'json');

  const omJson = await fetchJsonWithTimeout(
    omUrl.toString(),
    fetchFn,
    { Accept: 'application/json' },
    'Open-Meteo Geocoding API',
  );

  const omParsed = openMeteoGeocodingResponseSchema.safeParse(omJson);
  if (!omParsed.success) {
    throw new UpstreamServiceError('Geocoding service returned an unexpected response shape.');
  }

  const omLocations: IndianLocation[] = (omParsed.data.results ?? [])
    .filter((item) => item.country_code === 'IN')
    .map((item) => {
      const isExact = isAuthoritativeOpenMeteoMatch(
        primaryQuery,
        item.name,
        item.feature_code,
        item.population,
      );
      return {
        id: `om:${item.id}`,
        name: item.name,
        originalProviderName: item.name,
        placeType: item.feature_code ?? null,
        villageOrLocality: item.admin3 ?? item.admin2 ?? null,
        country: 'India',
        sourceId: String(item.id),
        confidence: null,
        providerRecords: [{
          source: OPEN_METEO_SOURCE,
          sourceId: String(item.id),
          name: item.name,
          state: item.admin1 ?? null,
          district: item.admin2 ?? null,
          subdistrict: item.admin3 ?? null,
          latitude: item.latitude,
          longitude: item.longitude,
        }],
        metadataConflict: false,
        searchScore: 0,
        state: item.admin1 ?? null,
        district: item.admin2 ?? null,
        subdistrict: item.admin3 ?? null,
        countryCode: 'IN',
        latitude: item.latitude,
        longitude: item.longitude,
        timezone: item.timezone ?? 'Asia/Kolkata',
        population: item.population ?? null,
        featureCode: item.feature_code ?? null,
        source: OPEN_METEO_SOURCE,
        attribution: OPEN_METEO_ATTR,
        matchType: isExact ? 'exact' : 'similar',
        ambiguous: false,
      };
    });

  const sources = [OPEN_METEO_SOURCE];
  const attributions = [OPEN_METEO_ATTR];

  let allCandidates = [...omLocations];
  const hasOmExact = omLocations.some((loc) => loc.matchType === 'exact');

  // If Open-Meteo lacks an authoritative city/district-HQ match (e.g., Motihari),
  // consult OpenStreetMap Nominatim as documented secondary database.
  if (!hasOmExact) {
    try {
      const osmLocations = await queryNominatimIndia(trimmedQuery, fetchFn, usingDefaultFetch);
      sources.push(NOMINATIM_SOURCE);
      attributions.push(NOMINATIM_ATTR);

      const hasOsmExactCity = osmLocations.some((loc) => loc.matchType === 'exact');
      // Avoid cluttering exact city match with administrative county boundary duplicates.
      const filteredOsm = hasOsmExactCity
        ? osmLocations.filter((loc) => loc.matchType === 'exact' || loc.featureCode !== 'boundary:administrative')
        : osmLocations;

      allCandidates = [...filteredOsm, ...allCandidates];
    } catch (error) {
      // If Open-Meteo also returned nothing, propagate upstream failure; otherwise keep
      // Open-Meteo's similarMatches honestly with exactMatchFound=false.
      if (omLocations.length === 0) {
        throw error;
      }
    }
  }

  const hasExactCandidateBeforeRecovery = allCandidates.some((loc) => loc.matchType === 'exact');
  if (!hasExactCandidateBeforeRecovery) {
    for (const variant of alternativeQueryVariants(primaryQuery)) {
      const variantUrl = new URL('https://geocoding-api.open-meteo.com/v1/search');
      variantUrl.searchParams.set('name', variant);
      variantUrl.searchParams.set('count', '10');
      variantUrl.searchParams.set('countryCode', 'IN');
      variantUrl.searchParams.set('language', 'en');
      variantUrl.searchParams.set('format', 'json');
      try {
        const variantJson = await fetchJsonWithTimeout(
          variantUrl.toString(),
          fetchFn,
          { Accept: 'application/json' },
          'Open-Meteo Geocoding API',
        );
        const variantParsed = openMeteoGeocodingResponseSchema.safeParse(variantJson);
        if (variantParsed.success) {
          const variantLocations = (variantParsed.data.results ?? [])
            .filter((item) => item.country_code === 'IN')
            .map((item): IndianLocation => {
              const isExact = isAuthoritativeOpenMeteoMatch(
                variant,
                item.name,
                item.feature_code,
                item.population,
              );
              return {
                id: `om:${item.id}`,
                name: item.name,
                originalProviderName: item.name,
                placeType: item.feature_code ?? null,
                villageOrLocality: item.admin3 ?? item.admin2 ?? null,
                country: 'India',
                sourceId: String(item.id),
                confidence: null,
                providerRecords: [{
                  source: OPEN_METEO_SOURCE,
                  sourceId: String(item.id),
                  name: item.name,
                  state: item.admin1 ?? null,
                  district: item.admin2 ?? null,
                  subdistrict: item.admin3 ?? null,
                  latitude: item.latitude,
                  longitude: item.longitude,
                }],
                metadataConflict: false,
                searchScore: 0,
                state: item.admin1 ?? null,
                district: item.admin2 ?? null,
                subdistrict: item.admin3 ?? null,
                countryCode: 'IN',
                latitude: item.latitude,
                longitude: item.longitude,
                timezone: item.timezone ?? 'Asia/Kolkata',
                population: item.population ?? null,
                featureCode: item.feature_code ?? null,
                source: OPEN_METEO_SOURCE,
                attribution: OPEN_METEO_ATTR,
                matchType: isExact ? 'exact' : 'similar',
                ambiguous: false,
              };
            });
          allCandidates = [...variantLocations, ...allCandidates];
        }
      } catch {
        // Preserve original-provider results; alternative lookup is best-effort.
      }
    }
  }

  if (options.geoapifyApiKey) {
    try {
      const geoapifyLocations = await queryGeoapifyIndia(
        trimmedQuery,
        options.geoapifyApiKey,
        fetchFn,
      );
      allCandidates = [...geoapifyLocations, ...allCandidates];
      sources.push(GEOAPIFY_SOURCE);
      attributions.push(GEOAPIFY_ATTR);
    } catch (error) {
      if (allCandidates.length === 0) throw error;
    }
  }

  const uniqueCandidates = new Map<string, IndianLocation>();
  for (const candidate of allCandidates) {
    const key = [
      normalizePlaceName(candidate.name),
      candidate.latitude.toFixed(3),
      candidate.longitude.toFixed(3),
    ].join('|');
    const existing = uniqueCandidates.get(key);
    if (existing) {
      existing.providerRecords.push(...candidate.providerRecords);
      existing.metadataConflict =
        existing.metadataConflict ||
        existing.latitude.toFixed(3) !== candidate.latitude.toFixed(3) ||
        existing.longitude.toFixed(3) !== candidate.longitude.toFixed(3) ||
        normalizePlaceName(existing.state ?? '') !== normalizePlaceName(candidate.state ?? '') ||
        normalizePlaceName(existing.district ?? '') !== normalizePlaceName(candidate.district ?? '');
    } else {
      uniqueCandidates.set(key, candidate);
    }
  }

  const rankedCandidates = rankAndClassifyCandidates(trimmedQuery, [
    ...uniqueCandidates.values(),
  ]);
  const exactMatches = rankedCandidates.exactMatches;
  const recoveredMatches = rankedCandidates.recoveredMatches;
  const similarMatches = rankedCandidates.similarMatches;

  const exactMatchFound = exactMatches.length > 0;
  const payload: CitySearchResult = {
    query: trimmedQuery,
    countryFilter: 'IN',
    exactMatchFound,
    statusMessage: exactMatchFound
      ? null
      : 'Exact location not found in the connected geocoding source.',
    sources,
    attributions,
    exactMatches,
    recoveredMatches,
    similarMatches,
    results: [...exactMatches, ...recoveredMatches, ...similarMatches],
  };

  if (useCache) {
    searchCache.set(cacheKey, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      payload,
    });
  }

  return payload;
}
