import { useState } from 'react';
import { TrendingUp } from 'lucide-react';
import type { HourlyForecastPoint } from '../../types/artech';
import type { TranslationDictionary } from '../../i18n/types';

interface HourlyForecastChartProps {
  forecast: HourlyForecastPoint[];
  labels: TranslationDictionary;
}

function buildLinePath(
  points: { x: number; y: number | null }[],
  height: number,
  maxVal: number,
): string {
  const padTop = 16;
  const padBottom = 28;
  const plotHeight = height - padTop - padBottom;

  return points
    .map((pt, idx) => {
      if (pt.y === null) return null;
      const clamped = Math.max(0, pt.y);
      const yPos = padTop + plotHeight - (clamped / maxVal) * plotHeight;
      const cmd = idx === 0 || points[idx - 1].y === null ? 'M' : 'L';
      return `${cmd} ${pt.x.toFixed(1)} ${yPos.toFixed(1)}`;
    })
    .filter(Boolean)
    .join(' ');
}

export function HourlyForecastChart({
  forecast,
  labels,
}: HourlyForecastChartProps) {
  const [mode, setMode] = useState<'particulates' | 'indices'>('particulates');

  const slice = forecast.slice(0, 24);
  const width = 760;
  const height = 240;
  const padLeft = 44;
  const padRight = 18;
  const plotWidth = width - padLeft - padRight;

  const seriesA = slice.map((p) => (mode === 'particulates' ? p.pm2_5 : p.us_aqi));
  const seriesB = slice.map((p) => (mode === 'particulates' ? p.pm10 : p.european_aqi));

  const allValues = [...seriesA, ...seriesB].filter((v): v is number => v !== null);
  const maxVal = Math.max(50, ...allValues, 1) * 1.1;

  const xForIndex = (i: number) =>
    slice.length <= 1 ? padLeft : padLeft + (i / (slice.length - 1)) * plotWidth;

  const pathA = buildLinePath(
    seriesA.map((v, i) => ({ x: xForIndex(i), y: v })),
    height,
    maxVal,
  );
  const pathB = buildLinePath(
    seriesB.map((v, i) => ({ x: xForIndex(i), y: v })),
    height,
    maxVal,
  );

  const labelA = mode === 'particulates'
    ? labels.dashboard.forecast.legendPm25
    : labels.dashboard.forecast.legendUsAqi;
  const labelB = mode === 'particulates'
    ? labels.dashboard.forecast.legendPm10
    : labels.dashboard.forecast.legendEuropeanAqi;

  return (
    <section
      aria-label={labels.dashboard.common.forecastSectionLabel}
      className="w-full rounded-2xl border border-slate-800 bg-slate-900/80 p-5"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <TrendingUp className="h-4 w-4 text-emerald-400" />
          <h3 className="text-base font-semibold text-white">
            {labels.dashboard.forecast.title}
          </h3>
          <span className="rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-medium text-sky-300">
            {labels.dashboard.forecast.badge}
          </span>
        </div>

        <div className="flex rounded-xl border border-slate-700 bg-slate-950 p-1 text-xs">
          <button
            type="button"
            onClick={() => setMode('particulates')}
            className={`rounded-lg px-3 py-1 font-medium transition ${
              mode === 'particulates'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {labels.dashboard.forecast.metricParticulate}
          </button>
          <button
            type="button"
            onClick={() => setMode('indices')}
            className={`rounded-lg px-3 py-1 font-medium transition ${
              mode === 'indices'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {labels.dashboard.forecast.metricIndices}
          </button>
        </div>
      </div>

      {slice.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-400">
          {labels.dashboard.common.noHourlyData}
        </p>
      ) : (
        <>
          <div className="mb-2 flex flex-wrap gap-4 text-xs text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              {labelA}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-400" />
              {labelB}
            </span>
          </div>

          <div dir="ltr" className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              preserveAspectRatio="xMidYMid meet"
              role="img"
              aria-label={`${labels.dashboard.forecast.title} (${labelA} and ${labelB})`}
              className="block h-auto max-h-80 w-full"
            >
              {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = 16 + (height - 44) * (1 - ratio);
                const val = Math.round(maxVal * ratio);
                return (
                  <g key={ratio}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={width - padRight}
                      y2={y}
                      stroke="#1e293b"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={padLeft - 6}
                      y={y + 4}
                      textAnchor="end"
                      fill="#94a3b8"
                      fontSize="10"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {pathB && (
                <path
                  d={pathB}
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {pathA && (
                <path
                  d={pathA}
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {slice.map((point, idx) => {
                if (idx % 4 !== 0 && idx !== slice.length - 1) return null;
                const x = xForIndex(idx);
                const hourLabel = point.time.slice(11, 16);
                return (
                  <text
                    key={point.time}
                    x={x}
                    y={height - 8}
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize="10"
                  >
                    {hourLabel}
                  </text>
                );
              })}
            </svg>
          </div>
        </>
      )}
    </section>
  );
}
