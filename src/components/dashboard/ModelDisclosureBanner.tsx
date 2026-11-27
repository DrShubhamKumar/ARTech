import { AlertTriangle, Clock, Database, MapPin } from 'lucide-react';
import type { AirQualityReport } from '../../types/artech';

interface ModelDisclosureBannerProps {
  report: AirQualityReport;
  labels: {
    modelBadge: string;
    sourceLabel: string;
    locationSourceLabel: string;
    dataTypeLabel: string;
    updatedLabel: string;
    coordsLabel: string;
  };
}

export function ModelDisclosureBanner({ report, labels }: ModelDisclosureBannerProps) {
  const { location, metadata } = report;
  const locationLine = [location.name, location.subdistrict, location.district, location.state]
    .filter(Boolean)
    .join(', ');

  return (
    <section
      aria-label="Location and data source disclosure"
      className="w-full space-y-3 rounded-2xl border border-amber-500/30 bg-slate-900/90 p-5 shadow-lg"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <MapPin className="h-5 w-5 shrink-0 text-emerald-400" />
            <h2 className="text-xl font-bold text-white">{locationLine}</h2>
            <span className="rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-xs font-medium text-sky-300">
              {labels.modelBadge}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            {labels.coordsLabel}:{' '}
            <span className="font-mono text-slate-300">
              {location.requestedLatitude.toFixed(4)}°N, {location.requestedLongitude.toFixed(4)}°E
            </span>{' '}
            (grid:{' '}
            <span className="font-mono text-slate-300">
              {location.gridLatitude.toFixed(2)}°, {location.gridLongitude.toFixed(2)}°
            </span>
            )
            {location.locationSource && (
              <>
                {' '}
                • {labels.locationSourceLabel}:{' '}
                <span className="text-slate-300">{location.locationSource}</span>
              </>
            )}
            {location.locationId && (
              <>
                {' '}
                • ID: <span className="font-mono text-slate-300">{location.locationId}</span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-3 text-xs text-slate-300">
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-1.5">
            <Database className="h-3.5 w-3.5 text-amber-400" />
            <span>
              {labels.sourceLabel}: <strong>{metadata.source}</strong>
            </span>
          </div>
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-1.5">
            <Clock className="h-3.5 w-3.5 text-sky-400" />
            <span>
              {labels.updatedLabel}:{' '}
              <strong>
                {metadata.timestamp ? `${metadata.timestamp} (${metadata.timezone})` : 'Unavailable'}
              </strong>
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3.5 text-xs text-amber-100">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
        <div className="space-y-1">
          <p>
            <strong>{labels.dataTypeLabel}: Model Estimate / Model Forecast.</strong>{' '}
            {metadata.modelDisclosure}
          </p>
          <p className="text-amber-200/90">{metadata.cpcbDisclosure}</p>
          {metadata.reliabilityMessage && (
            <p className="font-medium text-rose-200">{metadata.reliabilityMessage}</p>
          )}
        </div>
      </div>
    </section>
  );
}
