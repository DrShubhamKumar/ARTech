import { Wind } from 'lucide-react';
import type { PollutantReading } from '../../types/artech';

interface PollutantGridProps {
  pollutants: PollutantReading[];
  timestamp: string | null;
  title: string;
  unavailableLabel: string;
}

export function PollutantGrid({
  pollutants,
  timestamp,
  title,
  unavailableLabel,
}: PollutantGridProps) {
  return (
    <section aria-label="Pollutant concentrations" className="w-full space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-base font-semibold text-white">
          <Wind className="h-4 w-4 text-sky-400" />
          <span>{title}</span>
        </h3>
        <span className="text-xs text-slate-400">
          Open-Meteo Model Estimate {timestamp ? `• ${timestamp}` : ''}
        </span>
      </div>

      <div className="grid w-full gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
        {pollutants.map((item) => (
          <article
            key={item.code}
            className="rounded-xl border border-slate-800 bg-slate-900/75 p-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-emerald-300">{item.formula}</span>
              <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                {item.unit}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">{item.label}</p>
            <p className="mt-3 text-2xl font-bold text-white">
              {item.value !== null ? item.value.toFixed(1) : unavailableLabel}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
