import { ShieldAlert } from 'lucide-react';
import type { AirQualityReport, AqiCategoryInfo } from '../../types/artech';

interface AqiSummaryCardsProps {
  report: AirQualityReport;
  lang: 'en' | 'hi';
  labels: {
    cpcbUnavailableTitle: string;
    cpcbUnavailableBody: string;
    cpcbReferenceLabel: string;
    unavailableValue: string;
  };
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
  { range: '0–50', en: 'Good', hi: 'अच्छा', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  { range: '51–100', en: 'Satisfactory', hi: 'संतोषजनक', cls: 'bg-lime-500/15 text-lime-300 border-lime-500/30' },
  { range: '101–200', en: 'Moderate', hi: 'मध्यम', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  { range: '201–300', en: 'Poor', hi: 'खराब', cls: 'bg-orange-500/15 text-orange-300 border-orange-500/30' },
  { range: '301–400', en: 'Very Poor', hi: 'बहुत खराब', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
  { range: '401–500', en: 'Severe', hi: 'गंभीर', cls: 'bg-red-600/20 text-red-200 border-red-500/40' },
];

export function AqiSummaryCards({ report, lang, labels }: AqiSummaryCardsProps) {
  const { usAqi, europeanAqi } = report.indices;

  return (
    <section aria-label="Air quality index summary" className="grid w-full gap-4 md:grid-cols-2 lg:grid-cols-3">
      {/* US AQI Card */}
      <article className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            {usAqi.label}
          </span>
          <span className="rounded-md bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
            {usAqi.unit}
          </span>
        </div>
        <div className="mt-3 flex items-baseline gap-3">
          <span className="text-4xl font-bold text-white">
            {usAqi.value !== null ? Math.round(usAqi.value) : labels.unavailableValue}
          </span>
          {usAqi.category && (
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${TONE_CLASSES[usAqi.category.tone]}`}
            >
              {lang === 'hi' ? usAqi.category.labelHi : usAqi.category.label}
            </span>
          )}
        </div>
        <p className="mt-3 text-xs text-slate-400">
          Scale: US EPA (0–500+). Atmospheric model estimate from Open-Meteo; not a CPCB station
          reading.
        </p>
      </article>

      {/* European AQI Card */}
      <article className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            {europeanAqi.label}
          </span>
          <span className="rounded-md bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
            {europeanAqi.unit}
          </span>
        </div>
        <div className="mt-3 flex items-baseline gap-3">
          <span className="text-4xl font-bold text-white">
            {europeanAqi.value !== null ? Math.round(europeanAqi.value) : labels.unavailableValue}
          </span>
          {europeanAqi.category && (
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${TONE_CLASSES[europeanAqi.category.tone]}`}
            >
              {lang === 'hi' ? europeanAqi.category.labelHi : europeanAqi.category.label}
            </span>
          )}
        </div>
        <p className="mt-3 text-xs text-slate-400">
          Scale: European Environment Agency (0–100+). Model estimate; distinct from US AQI and CPCB
          NAQI.
        </p>
      </article>

      {/* CPCB National AQI Card (Verified Station Only) */}
      <article className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
          <ShieldAlert className="h-4 w-4 text-amber-400" />
          <span>{labels.cpcbUnavailableTitle}</span>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-slate-300">{labels.cpcbUnavailableBody}</p>
        <p className="mt-3 text-[11px] font-medium text-slate-400">{labels.cpcbReferenceLabel}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {CPCB_REFERENCE_SCALE.map((band) => (
            <span
              key={band.range}
              className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${band.cls}`}
            >
              {band.range} {lang === 'hi' ? band.hi : band.en}
            </span>
          ))}
        </div>
      </article>
    </section>
  );
}
