import { useEffect, useRef, type KeyboardEvent } from 'react';
import type { AiConsent } from '../../types/artech';
import type { TranslationDictionary } from '../../i18n/types';

type ConsentChoice = Exclude<AiConsent, 'unset'>;

interface AiConsentModalProps {
  open: boolean;
  error?: string | null;
  onChoose: (choice: ConsentChoice) => boolean;
  onClose: () => void;
  labels: TranslationDictionary['privacy']['modal'];
}

export function AiConsentModal({
  open,
  error = null,
  onChoose,
  onClose,
  labels,
}: AiConsentModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement;
    closeButtonRef.current?.focus();
    return () => {
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, [open]);

  if (!open) return null;

  function choose(choice: ConsentChoice) {
    if (onChoose(choice)) onClose();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key !== 'Tab') return;

    const buttons = dialogRef.current?.querySelectorAll<HTMLButtonElement>(
      'button:not([disabled])',
    );
    if (!buttons?.length) return;
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/80 p-4 backdrop-blur-sm">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-consent-title"
        aria-describedby="ai-consent-description"
        onKeyDown={handleKeyDown}
        className="my-auto w-full max-w-2xl rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl sm:p-7"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300">
              {labels.eyebrow}
            </p>
            <h2 id="ai-consent-title" className="mt-2 text-xl font-bold text-white sm:text-2xl">
              {labels.title}
            </h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-400"
          >
            {labels.close}
          </button>
        </div>

        <div
          id="ai-consent-description"
          className="mt-5 space-y-3 text-sm leading-6 text-slate-300"
        >
          <p>{labels.familyLocal}</p>
          <p>{labels.noSendingNow}</p>
          <p>{labels.futureSharing}</p>
          <p>{labels.aqiOnlyExplanation}</p>
        </div>

        {error && (
          <p role="alert" className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200">
            {labels.saveFailed} {error}
          </p>
        )}

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => choose('allow_ai')}
            className="rounded-xl bg-emerald-400 px-4 py-3 text-sm font-semibold text-slate-950 hover:bg-emerald-300 focus:outline-none focus:ring-2 focus:ring-emerald-300 focus:ring-offset-2 focus:ring-offset-slate-900"
          >
            {labels.allowButton}
          </button>
          <button
            type="button"
            onClick={() => choose('aqi_only')}
            className="rounded-xl border border-slate-600 bg-slate-800 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300 focus:ring-offset-2 focus:ring-offset-slate-900"
          >
            {labels.aqiOnlyButton}
          </button>
        </div>
        <p className="mt-3 text-xs leading-5 text-slate-400">
          {labels.footer}
        </p>
      </div>
    </div>
  );
}
