import { ShieldAlert } from 'lucide-react';
import type { AirQualityReport, AqiCategoryInfo } from '../../types/artech';
import type { TranslationDictionary } from '../../i18n/types';

interface AqiSummaryCardsProps {
  report: AirQualityReport;
  labels: TranslationDictionary;
}

const TONE_CLASSES: Record<AqiCategoryInfo['tone'], string> = {
  good: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  satisfactory: 'border-lime-500/40 bg-lime-500/15 text-lime-300',
  moderate: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  poor: 'border-orange-500/40 bg-orange-500/15 text-orange-300',
  very_poor: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  severe: 'border-red-600/50 bg-red-600/20 text-red-200',
};

const CPCB_REFERENCE_SCALE = [
  { range: '0–50', key: 'good', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  { range: '51–100', key: 'satisfactory', cls: 'bg-lime-500/15 text-lime-300 border-lime-500/30' },
  { range: '101–200', key: 'moderate', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  { range: '201–300', key: 'poor', cls: 'bg-orange-500/15 text-orange-300 border-orange-500/30' },
  { range: '301–400', key: 'veryPoor', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
  { range: '401–500', key: 'severe', cls: 'bg-red-600/20 text-red-200 border-red-500/40' },
] as const;

type AqiCategoryKey = keyof TranslationDictionary['dashboard']['aqi']['categories'];

const CATEGORY_LABEL_KEYS: Record<string, AqiCategoryKey> = {
  'CPCB_NAQI:0': 'good',
  'CPCB_NAQI:51': 'satisfactory',
  'CPCB_NAQI:101': 'moderate',
  'CPCB_NAQI:201': 'poor',
  'CPCB_NAQI:301': 'veryPoor',
  'CPCB_NAQI:401': 'severe',
  'US_AQI:0': 'good',
  'US_AQI:51': 'moderate',
  'US_AQI:101': 'unhealthyForSensitiveGroups',
  'US_AQI:151': 'unhealthy',
  'US_AQI:201': 'veryUnhealthy',
  'US_AQI:301': 'hazardous',
  'EUROPEAN_AQI:0': 'good',
  'EUROPEAN_AQI:21': 'fair',
  'EUROPEAN_AQI:41': 'moderate',
  'EUROPEAN_AQI:61': 'poor',
  'EUROPEAN_AQI:81': 'veryPoor',
  'EUROPEAN_AQI:101': 'extremelyPoor',
};

function getCategoryLabel(category: AqiCategoryInfo, labels: TranslationDictionary): string {
  const key = CATEGORY_LABEL_KEYS[`${category.standard}:${category.min}`] ?? 'unknown';
  return labels.dashboard.aqi.categories[key];
}

export function AqiSummaryCards({ report, labels }: AqiSummaryCardsProps) {
  const { usAqi, europeanAqi } = report.indices;
  const aqiLabels = labels.dashboard.aqi;

  return (
    <section
      aria-label={labels.dashboard.common.aqiSummaryLabel}
      className="grid w-full gap-4 md:grid-cols-2 lg:grid-cols-3"
    >
      <article className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            {aqiLabels.usLabel}
          </span>
          <span className="rounded-md bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
            {usAqi.unit}
          </span>
        </div>
        <div className="mt-3 flex items-baseline gap-3">
          <span className="text-4xl font-bold text-white">
            {usAqi.value !== null
              ? Math.round(usAqi.value)
              : labels.dashboard.common.unavailable}
          </span>
          {usAqi.category && (
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${TONE_CLASSES[usAqi.category.tone]}`}
            >
              {getCategoryLabel(usAqi.category, labels)}
            </span>
          )}
        </div>
        <p className="mt-3 text-xs text-slate-400">{aqiLabels.usScaleExplanation}</p>
      </article>

      <article className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            {aqiLabels.europeanLabel}
          </span>
          <span className="rounded-md bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
            {europeanAqi.unit}
          </span>
        </div>
        <div className="mt-3 flex items-baseline gap-3">
          <span className="text-4xl font-bold text-white">
            {europeanAqi.value !== null
              ? Math.round(europeanAqi.value)
              : labels.dashboard.common.unavailable}
          </span>
          {europeanAqi.category && (
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${TONE_CLASSES[europeanAqi.category.tone]}`}
            >
              {getCategoryLabel(europeanAqi.category, labels)}
            </span>
          )}
        </div>
        <p className="mt-3 text-xs text-slate-400">{aqiLabels.europeanScaleExplanation}</p>
      </article>

      <article className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
          <ShieldAlert className="h-4 w-4 text-amber-400" />
          <span>{aqiLabels.cpcbUnavailableTitle}</span>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-slate-300">
          {aqiLabels.cpcbUnavailableBody}
        </p>
        <p className="mt-3 text-[11px] font-medium text-slate-400">
          {aqiLabels.cpcbReferenceLabel}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {CPCB_REFERENCE_SCALE.map((band) => (
            <span
              key={band.range}
              className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${band.cls}`}
            >
              {band.range} {aqiLabels.categories[band.key]}
            </span>
          ))}
        </div>
      </article>
    </section>
  );
}
