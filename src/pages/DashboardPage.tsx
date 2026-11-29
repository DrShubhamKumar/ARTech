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
import { useTranslation } from '../hooks/useTranslation';
import type { Language } from '../i18n/types';
import { fetchAirQuality, searchIndianCities } from '../services/apiClient';
import type { AirQualityReport } from '../types/artech';

interface DashboardPageProps {
  lang: Language;
  onReportChange?: (report: AirQualityReport | null) => void;
}

type DashboardError = 'initialLocationError' | 'aqiLoadFailed';

export function DashboardPage({ lang, onReportChange }: DashboardPageProps) {
  const t = useTranslation(lang);

  const [selected, setSelected] = useState<SelectedLocationPayload | null>(null);
  const [report, setReport] = useState<AirQualityReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<DashboardError | null>(null);
  const [searchedQuery, setSearchedQuery] = useState<string | null>(null);
  const latestRequestId = useRef(0);
  const selectedMatchLabels = {
    exact: t.location.selected.exactMatch,
    recovered: t.location.selected.recoveredMatch,
    similar: t.location.selected.similarMatch,
  };

  const loadAqiForPlace = useCallback(async (place: SelectedLocationPayload) => {
    const requestId = ++latestRequestId.current;
    setSelected(place);
    setReport(null);
    onReportChange?.(null);
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAirQuality(place);
      if (requestId === latestRequestId.current) {
        setReport(data);
        onReportChange?.(data);
      }
    } catch {
      if (requestId === latestRequestId.current) {
        setError('aqiLoadFailed');
      }
    } finally {
      if (requestId === latestRequestId.current) {
        setLoading(false);
      }
    }
  }, [onReportChange]);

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
          setError('initialLocationError');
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
      } catch {
        if (active && latestRequestId.current === 0) {
          setLoading(false);
          setError('initialLocationError');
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
        labels={t.location}
        onSearchStart={(searched) => setSearchedQuery(searched)}
        onSelectLocation={(place) => {
          void loadAqiForPlace(place);
        }}
      />

      {(searchedQuery || selected) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/60 px-3.5 py-2 text-xs">
          {searchedQuery && (
            <span className="text-slate-400">
              {t.location.selected.searched}{' '}
              <span className="font-medium text-slate-200">{searchedQuery}</span>
            </span>
          )}
          {selected && (
            <span className="text-slate-400">
              {t.location.selected.dashboardSelected}{' '}
              <span className="font-medium text-slate-200">
                {[
                  selected.sourceType === 'gps'
                    ? t.location.selected.currentGpsLocation
                    : selected.name,
                  selected.subdistrict,
                  selected.district,
                  selected.state,
                ]
                  .filter((value, index, values) => value && values.indexOf(value) === index)
                  .join(', ')}{' '}
                ({selected.lat.toFixed(4)}°N, {selected.lon.toFixed(4)}°E)
              </span>
              {selected.matchType && (
                <span className="ms-2 rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">
                  {selectedMatchLabels[selected.matchType]}
                </span>
              )}
            </span>
          )}
        </div>
      )}

      {loading && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-8 text-center text-sm text-slate-300">
          {t.dashboard.common.loadingAqi}
        </div>
      )}

      {!loading && error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-5 text-sm text-rose-200"
        >
          <div className="flex items-start gap-3">
            <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
            <span>{t.dashboard.common[error]}</span>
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
              {t.dashboard.common.retry}
            </button>
          )}
        </div>
      )}

      {!loading && !error && report && (
        <div className="space-y-6">
          <ModelDisclosureBanner report={report} labels={t} />
          <AqiSummaryCards report={report} labels={t} />
          <PollutantGrid
            pollutants={report.pollutants}
            timestamp={report.metadata.timestamp}
            labels={t}
          />
          <HourlyForecastChart forecast={report.hourlyForecast} labels={t} />
        </div>
      )}
    </div>
  );
}
