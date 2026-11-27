import { useState } from 'react';
import { Activity, Languages } from 'lucide-react';
import { en } from './i18n/en';
import { hi } from './i18n/hi';
import { DashboardPage } from './pages/DashboardPage';

export function App() {
  const [lang, setLang] = useState<'en' | 'hi'>('en');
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
        <DashboardPage lang={lang} />
      </main>
    </div>
  );
}

export default App;
