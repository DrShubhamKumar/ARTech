import { useEffect, useMemo, useState } from 'react';
import { Activity, Languages } from 'lucide-react';
import { useDeviceStorage } from './hooks/useDeviceStorage';
import { isLanguage, useTranslation } from './hooks/useTranslation';
import type { Language } from './i18n/types';
import { createAiChatAqiContext } from './services/aiAqiContext';
import { AI_CONSENT_STORAGE_KEY, isAiConsent } from './services/aiConsent';
import { AIChatPage } from './pages/AIChatPage';
import { DashboardPage } from './pages/DashboardPage';
import { FamilyProfilePage } from './pages/FamilyProfilePage';
import type { AiConsent, AirQualityReport } from './types/artech';

const LANGUAGE_STORAGE_KEY = 'artech:language';
const PAGE_STORAGE_KEY = 'artech:page';
const PAGE_OPTIONS = ['dashboard', 'family', 'assistant'] as const;
type AppPage = (typeof PAGE_OPTIONS)[number];

const LANGUAGE_OPTIONS: ReadonlyArray<{ code: Language; name: string }> = [
  { code: 'en', name: 'English' },
  { code: 'hi', name: 'हिन्दी' },
  { code: 'gu', name: 'ગુજરાતી' },
  { code: 'bn', name: 'বাংলা' },
  { code: 'mr', name: 'मराठी' },
  { code: 'ta', name: 'தமிழ்' },
  { code: 'te', name: 'తెలుగు' },
  { code: 'kn', name: 'ಕನ್ನಡ' },
  { code: 'ml', name: 'മലയാളം' },
  { code: 'pa', name: 'ਪੰਜਾਬੀ' },
  { code: 'or', name: 'ଓଡ଼ିଆ' },
  { code: 'as', name: 'অসমীয়া' },
  { code: 'ur', name: 'اردو' },
];

function readLanguagePreference(): { language: Language; failed: boolean } {
  if (typeof window === 'undefined') return { language: 'en', failed: false };
  try {
    const savedLanguage = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return {
      language: isLanguage(savedLanguage) ? savedLanguage : 'en',
      failed: false,
    };
  } catch {
    return { language: 'en', failed: true };
  }
}

function isAppPage(value: string | null): value is AppPage {
  return PAGE_OPTIONS.some((pageOption) => pageOption === value);
}

function readPagePreference(): AppPage {
  if (typeof window === 'undefined') return 'dashboard';
  try {
    const savedPage = window.sessionStorage.getItem(PAGE_STORAGE_KEY);
    return isAppPage(savedPage) ? savedPage : 'dashboard';
  } catch {
    return 'dashboard';
  }
}

export function App() {
  const [initialLanguage] = useState(readLanguagePreference);
  const [lang, setLang] = useState<Language>(initialLanguage.language);
  const [languageStorageError, setLanguageStorageError] = useState(
    initialLanguage.failed,
  );
  const [initialPage] = useState(readPagePreference);
  const [page, setPage] = useState<AppPage>(initialPage);
  const [familyProfileVisited, setFamilyProfileVisited] = useState(
    initialPage === 'family',
  );
  const [assistantVisited, setAssistantVisited] = useState(
    initialPage === 'assistant',
  );
  const consentStorage = useDeviceStorage<AiConsent>({
    key: AI_CONSENT_STORAGE_KEY,
    mode: 'local',
    validate: isAiConsent,
  });
  const [aiConsent, setAiConsent] = useState<AiConsent>('unset');
  const [aqiReport, setAqiReport] = useState<AirQualityReport | null>(null);
  const consentRead = consentStorage.read;
  const t = useTranslation(lang);
  const isAssistantPage = page === 'assistant';
  const aqiContext = useMemo(
    () =>
      aiConsent === 'aqi_only' && aqiReport
        ? createAiChatAqiContext(aqiReport) ?? undefined
        : undefined,
    [aiConsent, aqiReport],
  );

  useEffect(() => {
    const result = consentRead();
    setAiConsent(result.ok ? result.value ?? 'unset' : 'unset');
  }, [consentRead]);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(PAGE_STORAGE_KEY, page);
    } catch {
      // Page navigation remains usable when session storage is unavailable.
    }
  }, [page]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr';
    document.title = t.app.documentTitle;

    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
      setLanguageStorageError(false);
    } catch {
      setLanguageStorageError(true);
    }
  }, [lang, t.app.documentTitle]);

  return (
    <div className="app-shell flex h-dvh w-full flex-col overflow-hidden bg-slate-950 text-slate-100">
      <header className="app-header w-full shrink-0 border-b border-slate-800 bg-slate-900/75 backdrop-blur">
        <div className="mx-auto flex w-full max-w-screen-2xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4 lg:px-8">
          <div className="app-brand flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-white">{t.app.brand}</h1>
              <p className="hidden text-xs text-slate-400 sm:block">{t.app.subtitle}</p>
            </div>
          </div>

          <div className="flex w-full flex-wrap items-center justify-between gap-2.5 sm:w-auto sm:flex-nowrap sm:justify-end">
            <nav aria-label={t.app.mainNavigation} className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                aria-current={page === 'dashboard' ? 'page' : undefined}
                onClick={() => setPage('dashboard')}
                className={`rounded-xl px-3 py-1.5 text-xs font-medium transition focus:outline-none focus:ring-2 focus:ring-emerald-400 ${
                  page === 'dashboard'
                    ? 'bg-emerald-500/15 text-emerald-200'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {t.app.dashboardNavigation}
              </button>
              <button
                type="button"
                aria-current={page === 'family' ? 'page' : undefined}
                onClick={() => {
                  setFamilyProfileVisited(true);
                  setPage('family');
                }}
                className={`rounded-xl px-3 py-1.5 text-xs font-medium transition focus:outline-none focus:ring-2 focus:ring-emerald-400 ${
                  page === 'family'
                    ? 'bg-emerald-500/15 text-emerald-200'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {t.app.familyNavigation}
              </button>
              <button
                type="button"
                aria-current={page === 'assistant' ? 'page' : undefined}
                onClick={() => {
                  setAssistantVisited(true);
                  setPage('assistant');
                }}
                className={`rounded-xl px-3 py-1.5 text-xs font-medium transition focus:outline-none focus:ring-2 focus:ring-emerald-400 ${
                  page === 'assistant'
                    ? 'bg-emerald-500/15 text-emerald-200'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {t.app.assistantNavigation}
              </button>
            </nav>
            <span className="hidden rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300 sm:inline-flex">
              {t.app.stageBadge}
            </span>
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-slate-700">
              <Languages className="h-3.5 w-3.5 text-sky-400" />
              <span className="sr-only">{t.app.languageSelectorLabel}</span>
              <select
                aria-label={t.app.languageSelectorLabel}
                value={lang}
                onChange={(event) => {
                  if (isLanguage(event.target.value)) setLang(event.target.value);
                }}
                className="cursor-pointer bg-transparent text-inherit focus:outline-none focus:ring-2 focus:ring-sky-400"
              >
                {LANGUAGE_OPTIONS.map((option) => (
                  <option
                    key={option.code}
                    value={option.code}
                    className="bg-slate-900 text-slate-100"
                  >
                    {option.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </header>

      <main
        className={`mx-auto flex min-h-0 w-full max-w-screen-2xl flex-1 flex-col ${
          isAssistantPage
            ? 'overflow-hidden px-0 py-0'
            : 'overflow-y-auto px-4 py-6 sm:px-6 lg:px-8'
        }`}
      >
        {languageStorageError && (
          <p role="alert" className="mb-4 shrink-0 px-4 pt-3 text-sm text-amber-300 sm:px-6 lg:px-8">
            {t.app.languageStorageError}
          </p>
        )}
        <div hidden={page !== 'dashboard'}>
          <DashboardPage lang={lang} onReportChange={setAqiReport} />
        </div>
        {familyProfileVisited && (
          <div hidden={page !== 'family'}>
            <FamilyProfilePage lang={lang} onConsentChange={setAiConsent} />
          </div>
        )}
        {assistantVisited && (
          <div hidden={page !== 'assistant'} className="min-h-0 flex-1">
            <AIChatPage lang={lang} aqiContext={aqiContext} />
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
