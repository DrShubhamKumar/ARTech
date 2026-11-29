import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/App';
import { useTranslation } from '../../src/hooks/useTranslation';
import type { Language } from '../../src/i18n/types';

vi.mock('../../src/pages/DashboardPage', () => ({
  DashboardPage: ({ lang }: { lang: Language }) => {
    const t = useTranslation(lang);
    return <p>{t.dashboard.forecast.title}</p>;
  },
}));

vi.mock('../../src/pages/FamilyProfilePage', () => ({
  FamilyProfilePage: ({ lang }: { lang: Language }) => {
    const t = useTranslation(lang);
    return (
      <>
        <h2>{t.family.page.title}</h2>
        <p>{t.privacy.center.title}</p>
      </>
    );
  },
}));

afterEach(() => {
  cleanup();
  localStorage.removeItem('artech:language');
  document.documentElement.lang = 'en';
  document.documentElement.dir = 'ltr';
  document.title = 'ARTech — Urban Air Quality Assistant';
  vi.restoreAllMocks();
});

describe('App language selection', () => {
  it('switches rendered content and document metadata immediately', () => {
    render(<App />);

    expect(
      screen.getByText('24-Hour Hourly Model Forecast'),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByRole('combobox'), {
      target: { value: 'ur' },
    });

    expect(
      screen.getByText('24 گھنٹے کی فی گھنٹہ ماڈل پیش گوئی'),
    ).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('ur');
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.title).toBe('ARTech — شہری ہوا کے معیار کا معاون');

    fireEvent.change(screen.getByRole('combobox'), {
      target: { value: 'hi' },
    });
    expect(document.documentElement.lang).toBe('hi');
    expect(document.documentElement.dir).toBe('ltr');
    expect(document.title).toBe('ARTech — शहरी वायु गुणवत्ता सहायक');
  });

  it('persists the selected language across remounts', () => {
    const firstRender = render(<App />);
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'English',
      'हिन्दी',
      'ગુજરાતી',
      'বাংলা',
      'मराठी',
      'தமிழ்',
      'తెలుగు',
      'ಕನ್ನಡ',
      'മലയാളം',
      'ਪੰਜਾਬੀ',
      'ଓଡ଼ିଆ',
      'অসমীয়া',
      'اردو',
    ]);
    fireEvent.change(screen.getByRole('combobox'), {
      target: { value: 'gu' },
    });
    expect(localStorage.getItem('artech:language')).toBe('gu');
    firstRender.unmount();

    render(<App />);
    expect(screen.getByRole('combobox')).toHaveValue('gu');
    expect(screen.getByText('24 કલાકની કલાકદીઠ મોડેલ આગાહી')).toBeInTheDocument();
  });

  it('falls back to English for an invalid saved language', () => {
    localStorage.setItem('artech:language', 'xx');

    render(<App />);

    expect(screen.getByRole('combobox')).toHaveValue('en');
    expect(screen.getByText('24-Hour Hourly Model Forecast')).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dir).toBe('ltr');
    expect(localStorage.getItem('artech:language')).toBe('en');
  });

  it('translates family profile and privacy center content when navigating', () => {
    render(<App />);
    fireEvent.change(screen.getByRole('combobox'), {
      target: { value: 'bn' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'পরিবারের প্রোফাইল' }));

    expect(screen.getByRole('heading', { name: 'পরিবারের প্রোফাইল' })).toBeInTheDocument();
    expect(screen.getByText('AI গোপনীয়তা ও সম্মতি')).toBeInTheDocument();
  });

  it('adds the translated assistant navigation without removing existing pages', () => {
    render(<App />);
    fireEvent.change(screen.getByRole('combobox'), {
      target: { value: 'ur' },
    });

    expect(screen.getByRole('button', { name: 'ڈیش بورڈ' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'خاندانی پروفائل' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'AI معاون' }));
    expect(screen.getByRole('heading', { level: 1, name: 'ARTech AI' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: 'آج میں آپ کی کیا مدد کر سکتا ہوں؟' }),
    ).toBeInTheDocument();
  });

  it('does not make network requests to switch languages', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    render(<App />);
    fireEvent.change(screen.getByRole('combobox'), {
      target: { value: 'ta' },
    });

    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
