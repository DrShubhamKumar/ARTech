import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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
  localStorage.removeItem('artech:ai-active-workspace');
  sessionStorage.removeItem('artech:page');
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

  it('restores the AI Assistant page after a remount', async () => {
    const firstRender = render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'AI Assistant' }));
    await waitFor(() => {
      expect(sessionStorage.getItem('artech:page')).toBe('assistant');
    });
    expect(screen.getByRole('heading', { level: 1, name: 'ARTech AI' })).toBeInTheDocument();
    firstRender.unmount();

    render(<App />);

    expect(screen.getByRole('button', { name: 'AI Assistant' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('heading', { level: 1, name: 'ARTech AI' })).toBeInTheDocument();
  });

  it('restores Dashboard when Dashboard was the last selected page', () => {
    sessionStorage.setItem('artech:page', 'dashboard');

    render(<App />);

    expect(screen.getByRole('button', { name: 'Dashboard' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByText('24-Hour Hourly Model Forecast')).toBeInTheDocument();
  });

  it('defaults to Dashboard when no page preference is stored', async () => {
    render(<App />);

    expect(screen.getByRole('button', { name: 'Dashboard' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await waitFor(() => {
      expect(sessionStorage.getItem('artech:page')).toBe('dashboard');
    });
  });

  it('defaults to Dashboard and replaces an invalid stored page', async () => {
    sessionStorage.setItem('artech:page', 'unknown-page');

    render(<App />);

    expect(screen.getByRole('button', { name: 'Dashboard' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await waitFor(() => {
      expect(sessionStorage.getItem('artech:page')).toBe('dashboard');
    });
  });

  it('keeps the visited AI Assistant mounted while navigating between pages', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'AI Assistant' }));
    const messageInput = screen.getByLabelText('Your question');
    fireEvent.change(messageInput, { target: { value: 'Keep this draft' } });

    fireEvent.click(screen.getByRole('button', { name: 'Dashboard' }));
    fireEvent.click(screen.getByRole('button', { name: 'AI Assistant' }));

    expect(screen.getByLabelText('Your question')).toHaveValue('Keep this draft');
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
