import { useState } from 'react';
import { Activity, Languages } from 'lucide-react';
import { en } from './i18n/en';
import { hi } from './i18n/hi';
import { DashboardPage } from './pages/DashboardPage';
import { FamilyProfilePage } from './pages/FamilyProfilePage';

export function App() {
  const [lang, setLang] = useState<'en' | 'hi'>('en');
  const [page, setPage] = useState<'dashboard' | 'family'>('dashboard');
  const [familyProfileVisited, setFamilyProfileVisited] = useState(false);
  const t = lang === 'hi' ? hi : en;

  return (
    <div className="min-h-screen w-full bg-slate-950 text-slate-100">
      <header className="w-full border-b border-slate-800 bg-slate-900/75 backdrop-blur">
        <div className="mx-auto flex w-full max-w-screen-2xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-white">{t.brand}</h1>
              <p className="text-xs text-slate-400">{t.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <nav aria-label="Main navigation" className="flex items-center gap-1">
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
                Dashboard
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
                Family Profile
              </button>
            </nav>
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
              {t.stageBadge}
            </span>
            <button
              type="button"
              onClick={() => setLang((prev) => (prev === 'en' ? 'hi' : 'en'))}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-slate-700"
            >
              <Languages className="h-3.5 w-3.5 text-sky-400" />
              <span>{t.langToggle}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-screen-2xl px-4 py-6 sm:px-6 lg:px-8">
        <div hidden={page !== 'dashboard'}>
          <DashboardPage lang={lang} />
        </div>
        {familyProfileVisited && (
          <div hidden={page !== 'family'}>
            <FamilyProfilePage />
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
