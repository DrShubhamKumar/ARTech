import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, XCircle } from 'lucide-react';
import { AqiSummaryCards } from '../components/dashboard/AqiSummaryCards';
import { HourlyForecastChart } from '../components/dashboard/HourlyForecastChart';
import { ModelDisclosureBanner } from '../components/dashboard/ModelDisclosureBanner';
import { PollutantGrid } from '../components/dashboard/PollutantGrid';
import {
  IndiaLocationSearch,
  type SelectedLocationPayload,
} from '../components/location/IndiaLocationSearch';
import { en } from '../i18n/en';
import { hi } from '../i18n/hi';
import { fetchAirQuality, searchIndianCities } from '../services/apiClient';
import type { AirQualityReport } from '../types/artech';

interface DashboardPageProps {
  lang: 'en' | 'hi';
}

export function DashboardPage({ lang }: DashboardPageProps) {
  const t = lang === 'hi' ? hi : en;

  const [selected, setSelected] = useState<SelectedLocationPayload | null>(null);
  const [report, setReport] = useState<AirQualityReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchedQuery, setSearchedQuery] = useState<string | null>(null);
  const latestRequestId = useRef(0);

  const loadAqiForPlace = useCallback(async (place: SelectedLocationPayload) => {
    const requestId = ++latestRequestId.current;
    setSelected(place);
    setReport(null);
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAirQuality(place);
      if (requestId === latestRequestId.current) {
        setReport(data);
      }
    } catch (err) {
      if (requestId === latestRequestId.current) {
        setError(err instanceof Error ? err.message : 'Unable to fetch air quality data.');
      }
    } finally {
      if (requestId === latestRequestId.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function bootstrapInitialLocation() {
      setLoading(true);
      setError(null);
      try {
        const search = await searchIndianCities('New Delhi');
        const firstExact = search.exactMatches[0];
        if (!active || latestRequestId.current > 0) return;
        if (!firstExact) {
          setLoading(false);
          setError('Search for any Indian city above to view live air quality model estimates.');
          return;
        }
        await loadAqiForPlace({
          locationId: firstExact.id,
          lat: firstExact.latitude,
          lon: firstExact.longitude,
          name: firstExact.name,
          state: firstExact.state,
          district: firstExact.district,
          subdistrict: firstExact.subdistrict,
          locationSource: firstExact.source,
          sourceType: 'search',
        });
      } catch (err) {
        if (active && latestRequestId.current === 0) {
          setLoading(false);
          setError(err instanceof Error ? err.message : 'Unable to load initial Indian location.');
        }
      }
    }

    void bootstrapInitialLocation();
    return () => {
      active = false;
    };
  }, [loadAqiForPlace]);

  return (
    <div className="w-full space-y-6">
      <IndiaLocationSearch
        lang={lang}
        labels={t}
        onSearchStart={(searched) => setSearchedQuery(searched)}
        onSelectLocation={(place) => {
          void loadAqiForPlace(place);
        }}
      />

      {(searchedQuery || selected) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/60 px-3.5 py-2 text-xs">
          {searchedQuery && (
            <span className="text-slate-400">
              Searched: <span className="font-medium text-slate-200">{searchedQuery}</span>
            </span>
          )}
          {selected && (
            <span className="text-slate-400">
              Dashboard selected:{' '}
              <span className="font-medium text-slate-200">
                {[selected.name, selected.subdistrict, selected.district, selected.state]
                  .filter((value, index, values) => value && values.indexOf(value) === index)
                  .join(', ')}{' '}
                ({selected.lat.toFixed(4)}°N, {selected.lon.toFixed(4)}°E)
              </span>
              {selected.matchType && (
                <span className="ml-2 rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">
                  {selected.matchType === 'exact'
                    ? 'Exact match'
                    : selected.matchType === 'recovered'
                      ? 'Recovered spelling'
                      : 'Similar match'}
                </span>
              )}
            </span>
          )}
        </div>
      )}

      {loading && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-8 text-center text-sm text-slate-300">
          {t.loadingAqi}
        </div>
      )}

      {!loading && error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-5 text-sm text-rose-200"
        >
          <div className="flex items-start gap-3">
            <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
          {selected && (
            <button
              type="button"
              onClick={() => {
                void loadAqiForPlace(selected);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/40 bg-rose-500/20 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-500/30"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {t.retry}
            </button>
          )}
        </div>
      )}

      {!loading && !error && report && (
        <div className="space-y-6">
          <ModelDisclosureBanner report={report} labels={t} />
          <AqiSummaryCards report={report} lang={lang} labels={t} />
          <PollutantGrid
            pollutants={report.pollutants}
            timestamp={report.metadata.timestamp}
            title={t.pollutantsTitle}
            unavailableLabel={t.unavailableValue}
          />
          <HourlyForecastChart
            forecast={report.hourlyForecast}
            title={t.forecastTitle}
            forecastBadge={t.forecastBadge}
            metricParticulateLabel={t.metricParticulate}
            metricIndicesLabel={t.metricIndices}
          />
        </div>
      )}
    </div>
  );
}
