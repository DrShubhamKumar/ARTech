import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, LocateFixed, MapPin, Search } from 'lucide-react';
import { searchIndianCities } from '../../services/apiClient';
import type { CitySearchResponse, IndianLocation } from '../../types/artech';
import type { TranslationDictionary } from '../../i18n/types';

export interface SelectedLocationPayload {
  locationId?: string | null;
  lat: number;
  lon: number;
  name: string;
  state?: string | null;
  district?: string | null;
  subdistrict?: string | null;
  locationSource?: string | null;
  sourceType: 'search' | 'gps';
  matchType?: 'exact' | 'recovered' | 'similar';
}

interface IndiaLocationSearchProps {
  labels: TranslationDictionary['location'];
  onSelectLocation: (loc: SelectedLocationPayload) => void;
  onSearchStart?: (query: string) => void;
}

function LocationCard({
  loc,
  labels,
  onPick,
  variant,
}: {
  loc: IndianLocation;
  labels: TranslationDictionary['location'];
  onPick: (loc: IndianLocation) => void;
  variant: 'exact' | 'similar';
}) {
  const borderCls =
    variant === 'exact'
      ? 'border-emerald-500/35 hover:border-emerald-400'
      : 'border-amber-500/30 hover:border-amber-400';

  return (
    <button
      type="button"
      onClick={() => onPick(loc)}
      className={`flex w-full flex-col gap-2 rounded-xl border ${borderCls} bg-slate-950/75 px-3.5 py-3 text-start transition hover:bg-slate-900`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="flex items-start gap-2">
          <MapPin
            className={`mt-0.5 h-4 w-4 shrink-0 ${
              variant === 'exact' ? 'text-emerald-400' : 'text-amber-400'
            }`}
          />
          <span className="text-sm font-semibold text-white">{loc.name}</span>
        </span>
        <div className="flex flex-wrap items-center gap-1">
          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[11px] text-slate-300">
            {loc.matchType === 'recovered'
              ? labels.results.recovered
              : loc.matchType === 'exact'
                ? labels.results.exact
                : labels.results.similar}
          </span>
          {loc.featureCode && (
            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-slate-300">
              {loc.featureCode}
            </span>
          )}
          {loc.ambiguous && (
            <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/20 px-1.5 py-0.5 text-[11px] text-amber-300">
              <AlertTriangle className="h-3 w-3" />
              {labels.results.ambiguous}
            </span>
          )}
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-x-3 gap-y-1 ps-6 text-xs text-slate-300">
        <div>
          <dt className="inline text-slate-500">{labels.results.placeType} </dt>
          <dd className="inline">{loc.placeType ?? '—'}</dd>
        </div>
        <div>
          <dt className="inline text-slate-500">{labels.results.villageLocality} </dt>
          <dd className="inline">{loc.villageOrLocality ?? '—'}</dd>
        </div>
        <div>
          <dt className="inline text-slate-500">{labels.results.state} </dt>
          <dd className="inline">{loc.state ?? '—'}</dd>
        </div>
        <div>
          <dt className="inline text-slate-500">{labels.results.district} </dt>
          <dd className="inline">{loc.district ?? '—'}</dd>
        </div>
        <div>
          <dt className="inline text-slate-500">{labels.results.subdistrict} </dt>
          <dd className="inline">{loc.subdistrict ?? '—'}</dd>
        </div>
        <div>
          <dt className="inline text-slate-500">{labels.results.country} </dt>
          <dd className="inline">{loc.country ?? loc.countryCode}</dd>
        </div>
        <div>
          <dt className="inline text-slate-500">{labels.results.coordinates} </dt>
          <dd className="inline font-mono text-[11px] text-slate-400">
            {loc.latitude.toFixed(4)}°N, {loc.longitude.toFixed(4)}°E
          </dd>
        </div>
      </dl>

      <div className="ps-6 text-[11px] text-slate-500">
        {labels.results.source} {loc.source} • {labels.results.recordId}{' '}
        <span className="font-mono">{loc.id}</span>
      </div>
    </button>
  );
}

export function IndiaLocationSearch({
  labels,
  onSelectLocation,
  onSearchStart,
}: IndiaLocationSearchProps) {
  const [query, setQuery] = useState('');
  const [searchResponse, setSearchResponse] = useState<CitySearchResponse | null>(null);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<keyof TranslationDictionary['location']['errors'] | null>(null);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestSearch = useRef(0);

  async function runSearch(trimmed: string) {
    const searchId = ++latestSearch.current;
    onSearchStart?.(trimmed);
    setSearching(true);
    setError(null);
    try {
      const data = await searchIndianCities(trimmed);
      if (searchId !== latestSearch.current) return;
      setSearchResponse(data);

      if (data.exactMatches.length === 1 && !data.exactMatches[0].ambiguous) {
        const only = data.exactMatches[0];
        onSelectLocation({
          locationId: only.id,
          lat: only.latitude,
          lon: only.longitude,
          name: only.name,
          state: only.state,
          district: only.district,
          subdistrict: only.subdistrict,
          locationSource: only.source,
          sourceType: 'search',
          matchType: 'exact',
        });
      }
    } catch {
      if (searchId === latestSearch.current) {
        setError('searchFailed');
        setSearchResponse(null);
      }
    } finally {
      if (searchId === latestSearch.current) setSearching(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setError('minimumQuery');
      return;
    }
    onSearchStart?.(trimmed);

    void runSearch(trimmed);
  }

  useEffect(() => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      latestSearch.current++;
      setSearching(false);
      setSearchResponse(null);
      return;
    }
    debounceTimer.current = setTimeout(() => {
      void runSearch(trimmed);
    }, 350);
    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, [query]);

  function handleGps() {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setError('gpsUnsupported');
      return;
    }

    setLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setSearchResponse(null);
        onSelectLocation({
          locationId: null,
          lat: Number(pos.coords.latitude.toFixed(4)),
          lon: Number(pos.coords.longitude.toFixed(4)),
          name: 'Current GPS Location',
          locationSource: 'Browser Geolocation API (User Device GPS)',
          sourceType: 'gps',
        });
      },
      () => {
        setLocating(false);
        setError('gpsDenied');
      },
      { enableHighAccuracy: false, timeout: 10000 },
    );
  }

  function pickResult(loc: IndianLocation) {
    onSelectLocation({
      locationId: loc.id,
      lat: loc.latitude,
      lon: loc.longitude,
      name: loc.name,
      state: loc.state,
      district: loc.district,
      subdistrict: loc.subdistrict,
      locationSource: loc.source,
      sourceType: 'search',
      matchType: loc.matchType,
    });
    setQuery(loc.name);
  }

  return (
    <section
      aria-label={labels.search.regionLabel}
      className="w-full space-y-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-4 shadow-lg sm:p-5"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={labels.search.placeholder}
            aria-label={labels.search.inputLabel}
            className="w-full rounded-xl border border-slate-700 bg-slate-950/80 py-2.5 pe-4 ps-10 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={searching}
          className="rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
        >
          {searching ? labels.search.searching : labels.search.button}
        </button>
      </form>

      {/* Separate, explicitly labelled GPS coordinates option */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-950/50 px-3.5 py-2.5">
        <span className="text-xs text-slate-400">{labels.search.gpsSeparateHint}</span>
        <button
          type="button"
          onClick={handleGps}
          disabled={locating}
          className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-1.5 text-xs font-medium text-sky-200 transition hover:bg-sky-500/20 disabled:opacity-60"
        >
          <LocateFixed className="h-3.5 w-3.5 text-sky-400" />
          <span>{locating ? labels.search.locating : labels.search.useGps}</span>
        </button>
      </div>

      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
          <span>{labels.errors[error]}</span>
          {query.trim().length >= 2 && (
            <button
              type="button"
              onClick={() => void runSearch(query.trim())}
              className="shrink-0 rounded-lg border border-rose-400/40 px-2.5 py-1 text-rose-100"
            >
              {labels.search.retry}
            </button>
          )}
        </div>
      )}

      {searching && (
        <p role="status" className="text-xs text-slate-400">
          {labels.search.searching}
        </p>
      )}

      {!error && searchResponse && (
        <div className="space-y-4">
          {!searchResponse.exactMatchFound && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-200"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{labels.results.noResults}</span>
            </div>
          )}

          {searchResponse.exactMatches.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>
                  {searchResponse.exactMatches.length > 1
                    ? labels.results.ambiguousHint
                    : labels.results.exactMatchesTitle}
                </span>
              </div>
              <ul className="grid gap-2.5 md:grid-cols-2 lg:grid-cols-3">
                {searchResponse.exactMatches.map((loc) => (
                  <li key={loc.id}>
                    <LocationCard loc={loc} labels={labels} onPick={pickResult} variant="exact" />
                  </li>
                ))}
              </ul>
            </div>
          )}

          {(searchResponse.recoveredMatches?.length ?? 0) > 0 && (
            <div className="space-y-2 border-t border-slate-800 pt-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-300">
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>{labels.results.recoveredHeading}</span>
              </div>
              <ul className="grid gap-2.5 md:grid-cols-2 lg:grid-cols-3">
                {searchResponse.recoveredMatches?.map((loc) => (
                  <li key={loc.id}>
                    <LocationCard loc={loc} labels={labels} onPick={pickResult} variant="similar" />
                  </li>
                ))}
              </ul>
            </div>
          )}

          {searchResponse.similarMatches.length > 0 && (
            <div className="space-y-2 border-t border-slate-800 pt-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>{labels.results.similarMatchesTitle}</span>
              </div>
              <ul className="grid gap-2.5 md:grid-cols-2 lg:grid-cols-3">
                {searchResponse.similarMatches.map((loc) => (
                  <li key={loc.id}>
                    <LocationCard loc={loc} labels={labels} onPick={pickResult} variant="similar" />
                  </li>
                ))}
              </ul>
            </div>
          )}

          {searchResponse.attributions.length > 0 && (
            <p className="text-[11px] text-slate-500">
              {labels.results.attributions} {searchResponse.attributions.join(' • ')}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
