import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AiConsentModal } from '../../src/components/privacy/AiConsentModal';
import { en } from '../../src/i18n/en';
import { FamilyProfilePage } from '../../src/pages/FamilyProfilePage';
import type { FamilyProfile } from '../../src/types/artech';

const CONSENT_KEY = 'artech:ai-consent';
const PROFILE_KEY = 'artech:family-profile';

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('AiConsentModal', () => {
  it('explains both choices without preselecting either', () => {
    render(
      <AiConsentModal
        open
        onChoose={vi.fn(() => true)}
        onClose={vi.fn()}
        labels={en.privacy.modal}
      />,
    );

    expect(screen.getByRole('dialog', { name: 'Your family preferences and AI' })).toBeInTheDocument();
    expect(screen.getByText(/currently stay on this device/i)).toBeInTheDocument();
    expect(screen.getByText(/does not send any family information/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Allow for AI' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Use AQI-Only (No Profile Shared)' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
  });

  it('sends allow_ai only after the user selects Allow for AI', () => {
    const onChoose = vi.fn(() => true);
    const onClose = vi.fn();
    render(
      <AiConsentModal
        open
        onChoose={onChoose}
        onClose={onClose}
        labels={en.privacy.modal}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Allow for AI' }));

    expect(onChoose).toHaveBeenCalledWith('allow_ai');
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('sends aqi_only when the user selects the AQI-only option', () => {
    const onChoose = vi.fn(() => true);
    const onClose = vi.fn();
    render(
      <AiConsentModal
        open
        onChoose={onChoose}
        onClose={onClose}
        labels={en.privacy.modal}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Use AQI-Only (No Profile Shared)' }));

    expect(onChoose).toHaveBeenCalledWith('aqi_only');
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('does not save a choice when closed with Close or Escape', () => {
    const onChoose = vi.fn(() => true);
    const onClose = vi.fn();
    const { rerender } = render(
      <AiConsentModal
        open
        onChoose={onChoose}
        onClose={onClose}
        labels={en.privacy.modal}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    rerender(
      <AiConsentModal
        open
        onChoose={onChoose}
        onClose={onClose}
        labels={en.privacy.modal}
      />,
    );
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

    expect(onChoose).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('keeps keyboard focus within the dialog', () => {
    render(
      <AiConsentModal
        open
        onChoose={vi.fn(() => true)}
        onClose={vi.fn()}
        labels={en.privacy.modal}
      />,
    );
    const aqiOnlyButton = screen.getByRole('button', {
      name: 'Use AQI-Only (No Profile Shared)',
    });

    fireEvent.keyDown(screen.getByRole('button', { name: 'Close' }), {
      key: 'Tab',
      shiftKey: true,
    });

    expect(aqiOnlyButton).toHaveFocus();
  });
});

describe('Family Profile consent settings', () => {
  async function openConsentDialog() {
    render(<FamilyProfilePage lang="en" />);
    await screen.findByText('Consent not selected');
    fireEvent.click(screen.getByRole('button', { name: 'Choose consent' }));
    return screen.findByRole('dialog', { name: 'Your family preferences and AI' });
  }

  it('starts unset and leaves consent unset when the modal is closed', async () => {
    await openConsentDialog();

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(screen.getByText('Consent not selected')).toBeInTheDocument();
    expect(localStorage.getItem(CONSENT_KEY)).toBeNull();
  });

  it('persists Allow for AI across a page remount', async () => {
    const { unmount } = render(<FamilyProfilePage lang="en" />);
    await screen.findByText('Consent not selected');
    fireEvent.click(screen.getByRole('button', { name: 'Choose consent' }));
    await screen.findByRole('dialog');
    fireEvent.click(screen.getByRole('button', { name: 'Allow for AI' }));

    expect(await screen.findByText('AI permission enabled')).toBeInTheDocument();
    expect(localStorage.getItem(CONSENT_KEY)).toBe('"allow_ai"');
    unmount();

    render(<FamilyProfilePage lang="en" />);
    expect(await screen.findByText('AI permission enabled')).toBeInTheDocument();
  });

  it('persists AQI-only mode without granting AI permission', async () => {
    await openConsentDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Use AQI-Only (No Profile Shared)' }));

    expect(await screen.findByText('AQI-only mode enabled')).toBeInTheDocument();
    expect(localStorage.getItem(CONSENT_KEY)).toBe('"aqi_only"');
  });

  it('withdraws AI permission immediately by saving AQI-only mode', async () => {
    localStorage.setItem(CONSENT_KEY, '"allow_ai"');
    render(<FamilyProfilePage lang="en" />);
    await screen.findByText('AI permission enabled');

    fireEvent.click(screen.getByRole('button', { name: 'Withdraw AI permission' }));

    expect(await screen.findByText('AQI-only mode enabled')).toBeInTheDocument();
    expect(localStorage.getItem(CONSENT_KEY)).toBe('"aqi_only"');
  });

  it('rejects invalid stored consent without treating it as permission', async () => {
    localStorage.setItem(CONSENT_KEY, '"future_ai"');
    render(<FamilyProfilePage lang="en" />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No AI permission is active.',
    );
    expect(screen.getByText('Consent not selected')).toBeInTheDocument();
    expect(localStorage.getItem(CONSENT_KEY)).toBe('"future_ai"');
  });

  it('retains family profiles when consent changes or is reset', async () => {
    const profile: FamilyProfile = {
      members: [{ id: 'member-1', label: 'Child', ageGroup: 'child' }],
    };
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    render(<FamilyProfilePage lang="en" />);
    await screen.findByText('Child');

    fireEvent.click(screen.getByRole('button', { name: 'Choose consent' }));
    await screen.findByRole('dialog');
    fireEvent.click(screen.getByRole('button', { name: 'Allow for AI' }));
    fireEvent.click(screen.getByRole('button', { name: 'Withdraw AI permission' }));

    expect(await screen.findByText('AQI-only mode enabled')).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(PROFILE_KEY) ?? 'null')).toEqual(profile);

    fireEvent.click(screen.getByRole('button', { name: 'Reset saved consent choice' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm reset' }));
    await waitFor(() => expect(localStorage.getItem(CONSENT_KEY)).toBeNull());
    expect(localStorage.getItem(PROFILE_KEY)).toBe(JSON.stringify(profile));
    expect(screen.getByText('Consent not selected')).toBeInTheDocument();
  });

  it('does not remove saved consent when only family profile data is cleared', async () => {
    localStorage.setItem(PROFILE_KEY, JSON.stringify({
      members: [{ id: 'member-1', label: 'Child' }],
    }));
    localStorage.setItem(CONSENT_KEY, '"aqi_only"');
    render(<FamilyProfilePage lang="en" />);
    await screen.findByText('Child');

    fireEvent.click(screen.getByRole('button', { name: 'Clear Saved Profile' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm clear' }));

    await waitFor(() => expect(localStorage.getItem(PROFILE_KEY)).toBeNull());
    expect(localStorage.getItem(CONSENT_KEY)).toBe('"aqi_only"');
  });

  it('does not make backend or external API calls', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    await openConsentDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Allow for AI' }));

    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
