import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/App';
import { FamilyCardList } from '../../src/components/family/FamilyCardList';
import { en } from '../../src/i18n/en';
import { FamilyProfilePage } from '../../src/pages/FamilyProfilePage';
import type { FamilyProfile } from '../../src/types/artech';

const PROFILE_KEY = 'artech:family-profile';

const SAVED_PROFILE: FamilyProfile = {
  members: [
    {
      id: 'member-1',
      label: 'Child',
      ageGroup: 'child',
      sensitivities: ['respiratory'],
    },
    {
      id: 'member-2',
      ageGroup: 'senior',
      sensitivities: ['heart'],
    },
  ],
};

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('FamilyCardList', () => {
  it('renders saved profiles and exposes edit/delete actions', () => {
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    render(
      <FamilyCardList
        profiles={SAVED_PROFILE.members}
        onEdit={onEdit}
        onDelete={onDelete}
        onAdd={vi.fn()}
        labels={en.family.cards}
        ageGroups={en.family.form.ageGroups}
        sensitivities={en.family.form.sensitivityNames}
      />,
    );

    expect(screen.getByText('Child')).toBeInTheDocument();
    expect(screen.getByText('Age group: Child')).toBeInTheDocument();
    expect(screen.getByText('Respiratory sensitivity')).toBeInTheDocument();
    expect(screen.getByText('Family Member')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Edit Child' }));
    expect(onEdit).toHaveBeenCalledWith(SAVED_PROFILE.members[0]);
  });

  it('shows an empty state and add action', () => {
    const onAdd = vi.fn();
    render(
      <FamilyCardList
        profiles={[]}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onAdd={onAdd}
        labels={en.family.cards}
        ageGroups={en.family.form.ageGroups}
        sensitivities={en.family.form.sensitivityNames}
      />,
    );

    expect(screen.getByText('No family preferences saved')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Add Family Member' }));
    expect(onAdd).toHaveBeenCalledOnce();
  });

  it('keeps a profile when delete is cancelled and deletes only the selected profile when confirmed', () => {
    const onDelete = vi.fn();
    render(
      <FamilyCardList
        profiles={SAVED_PROFILE.members}
        onEdit={vi.fn()}
        onDelete={onDelete}
        onAdd={vi.fn()}
        labels={en.family.cards}
        ageGroups={en.family.form.ageGroups}
        sensitivities={en.family.form.sensitivityNames}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Delete Child' }));
    const childCard = screen.getByText('Child').closest('article');
    expect(childCard).not.toBeNull();
    fireEvent.click(within(childCard as HTMLElement).getByRole('button', { name: 'Cancel' }));
    expect(onDelete).not.toHaveBeenCalled();
    expect(screen.getByText('Child')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Delete Child' }));
    fireEvent.click(
      within(childCard as HTMLElement).getByRole('button', { name: 'Confirm delete' }),
    );
    expect(onDelete).toHaveBeenCalledWith('member-1');
    expect(onDelete).toHaveBeenCalledOnce();
  });
});

describe('FamilyProfilePage', () => {
  it('loads stored preferences from localStorage', async () => {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(SAVED_PROFILE));
    render(<FamilyProfilePage lang="en" />);

    expect(await screen.findByText('Child')).toBeInTheDocument();
    expect(screen.getByText('Age group: Senior')).toBeInTheDocument();
  });

  it('saves a new profile through the device storage hook', async () => {
    render(<FamilyProfilePage lang="en" />);
    await screen.findByText('No family preferences saved');
    fireEvent.click(screen.getByRole('button', { name: 'Add preference' }));
    fireEvent.change(screen.getByLabelText('Optional label'), {
      target: { value: 'Adult' },
    });
    fireEvent.change(screen.getByLabelText('Age group (optional)'), {
      target: { value: 'adult' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add Family Member' }));

    expect(await screen.findByText('Adult')).toBeInTheDocument();
    const stored = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? 'null') as FamilyProfile;
    expect(stored.members).toHaveLength(1);
    expect(stored.members[0]).toMatchObject({
      label: 'Adult',
      ageGroup: 'adult',
    });
    expect(stored.members[0].id).toBeTruthy();
  });

  it('edits an existing profile and persists the change', async () => {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(SAVED_PROFILE));
    render(<FamilyProfilePage lang="en" />);
    await screen.findByText('Child');
    fireEvent.click(screen.getByRole('button', { name: 'Edit Child' }));
    fireEvent.change(screen.getByLabelText('Optional label'), {
      target: { value: 'Young member' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

    expect(await screen.findByText('Young member')).toBeInTheDocument();
    const stored = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? 'null') as FamilyProfile;
    expect(stored.members[0]).toMatchObject({
      id: 'member-1',
      label: 'Young member',
      ageGroup: 'child',
      sensitivities: ['respiratory'],
    });
  });

  it('deletes only the confirmed profile and clears only the family-profile key', async () => {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(SAVED_PROFILE));
    localStorage.setItem('artech:another-setting', '{"kept":true}');
    render(<FamilyProfilePage lang="en" />);
    await screen.findByText('Child');
    fireEvent.click(screen.getByRole('button', { name: 'Delete Child' }));
    const childCard = screen.getByText('Child').closest('article') as HTMLElement;
    fireEvent.click(within(childCard).getByRole('button', { name: 'Confirm delete' }));

    await waitFor(() => {
      const stored = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? 'null') as FamilyProfile;
      expect(stored.members.map((member) => member.id)).toEqual(['member-2']);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Clear Saved Profile' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm clear' }));
    await waitFor(() => expect(localStorage.getItem(PROFILE_KEY)).toBeNull());
    expect(localStorage.getItem('artech:another-setting')).toBe('{"kept":true}');
  });

  it('shows storage access errors instead of showing an empty profile as successfully loaded', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    render(<FamilyProfilePage lang="hi" />);

    expect(await screen.findByText('सहेजी गई प्रोफ़ाइल पढ़ी या अपडेट नहीं की जा सकी।')).toBeInTheDocument();
    expect(screen.queryByText('No family preferences saved')).not.toBeInTheDocument();
  });

  it('rejects stored profile fields outside the supported preference shape', async () => {
    localStorage.setItem(
      PROFILE_KEY,
      JSON.stringify({ members: [{ id: 'member-1', unexpected: true }] }),
    );
    render(<FamilyProfilePage lang="en" />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Saved profile storage could not be read or updated.',
    );
    expect(screen.queryByText('No family preferences saved')).not.toBeInTheDocument();
  });

  it('keeps form data visible and reports a failed save without showing success', async () => {
    render(<FamilyProfilePage lang="en" />);
    await screen.findByText('No family preferences saved');
    fireEvent.click(screen.getByRole('button', { name: 'Add preference' }));
    fireEvent.change(screen.getByLabelText('Optional label'), {
      target: { value: 'Child' },
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError');
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add Family Member' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Saved profile storage could not be read or updated.',
    );
    expect(screen.getByLabelText('Optional label')).toHaveValue('Child');
    expect(screen.queryByText('Preferences saved on this device.')).not.toBeInTheDocument();
  });

  it('migrates and merges preferences safely when switching storage modes', async () => {
    const destinationProfile: FamilyProfile = {
      members: [{ id: 'session-member', label: 'Session profile' }],
    };
    localStorage.setItem(PROFILE_KEY, JSON.stringify({
      members: [{ id: 'local-member', label: 'Persistent profile' }],
    }));
    sessionStorage.setItem(PROFILE_KEY, JSON.stringify(destinationProfile));
    render(<FamilyProfilePage lang="en" />);
    await screen.findByText('Persistent profile');

    fireEvent.change(screen.getByLabelText('Profile storage'), {
      target: { value: 'session' },
    });

    expect(await screen.findByText('Preferences from both storage modes were preserved.')).toBeInTheDocument();
    expect(localStorage.getItem(PROFILE_KEY)).toBeNull();
    const storedInSession = JSON.parse(sessionStorage.getItem(PROFILE_KEY) ?? 'null') as FamilyProfile;
    expect(storedInSession.members.map((member) => member.id).sort()).toEqual([
      'local-member',
      'session-member',
    ]);
  });

  it('keeps App dashboard navigation and the language selector available', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ exactMatches: [] }), { status: 200 }),
    );
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: 'Family Profile' }));
    expect(await screen.findByRole('heading', { name: 'Family Profile' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Dashboard' }));
    expect(await screen.findByLabelText('Search Indian city or town')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('combobox', { name: 'Select language' }), {
      target: { value: 'hi' },
    });
    expect(screen.getByRole('combobox', { name: 'भाषा चुनें' })).toHaveValue('hi');
  });
});
