import { useCallback, useEffect, useState } from 'react';
import { FamilyCardList } from '../components/family/FamilyCardList';
import { FamilyForm } from '../components/family/FamilyForm';
import { AiConsentModal } from '../components/privacy/AiConsentModal';
import { useDeviceStorage } from '../hooks/useDeviceStorage';
import type {
  AiConsent,
  FamilyAgeGroup,
  FamilyMemberPreference,
  FamilyProfile,
  FamilySensitivity,
  ProfileStorageMode,
} from '../types/artech';

const FAMILY_PROFILE_STORAGE_KEY = 'family-profile';
const AI_CONSENT_STORAGE_KEY = 'ai-consent';
const EMPTY_PROFILE: FamilyProfile = { members: [] };
const AGE_GROUPS = new Set<FamilyAgeGroup>(['child', 'adult', 'senior']);
const SENSITIVITIES = new Set<FamilySensitivity>(['respiratory', 'heart']);
const PROFILE_FIELDS = new Set(['members']);
const MEMBER_FIELDS = new Set(['id', 'label', 'ageGroup', 'sensitivities']);

function isAiConsent(value: unknown): value is AiConsent {
  return value === 'unset' || value === 'allow_ai' || value === 'aqi_only';
}

function isFamilyMemberPreference(value: unknown): value is FamilyMemberPreference {
  if (typeof value !== 'object' || value === null || !('id' in value)) return false;
  const member = value as Record<string, unknown>;
  if (!Object.keys(member).every((key) => MEMBER_FIELDS.has(key))) return false;
  if (typeof member.id !== 'string' || member.id.length === 0) return false;
  if (
    'label' in member &&
    (typeof member.label !== 'string' || member.label.length > 60)
  ) {
    return false;
  }
  if ('ageGroup' in member && !AGE_GROUPS.has(member.ageGroup as FamilyAgeGroup)) return false;
  if (
    'sensitivities' in member &&
    (!Array.isArray(member.sensitivities) ||
      !member.sensitivities.every((item) => SENSITIVITIES.has(item as FamilySensitivity)))
  ) {
    return false;
  }
  return true;
}

function isFamilyProfile(value: unknown): value is FamilyProfile {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('members' in value) ||
    !Object.keys(value).every((key) => PROFILE_FIELDS.has(key)) ||
    !Array.isArray(value.members) ||
    !value.members.every(isFamilyMemberPreference)
  ) {
    return false;
  }
  const ids = value.members.map((member) => member.id);
  return new Set(ids).size === ids.length;
}

function createMemberId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `member-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function mergeProfiles(
  primary: FamilyProfile,
  secondary: FamilyProfile,
): FamilyProfile {
  const byId = new Map(secondary.members.map((member) => [member.id, member]));
  for (const member of primary.members) byId.set(member.id, member);
  return { members: [...byId.values()] };
}

export function FamilyProfilePage() {
  const localStorage = useDeviceStorage<FamilyProfile>({
    key: FAMILY_PROFILE_STORAGE_KEY,
    mode: 'local',
    validate: isFamilyProfile,
  });
  const sessionStorage = useDeviceStorage<FamilyProfile>({
    key: FAMILY_PROFILE_STORAGE_KEY,
    mode: 'session',
    validate: isFamilyProfile,
  });
  const consentStorage = useDeviceStorage<AiConsent>({
    key: AI_CONSENT_STORAGE_KEY,
    mode: 'local',
    validate: isAiConsent,
  });

  const [mode, setMode] = useState<ProfileStorageMode>('local');
  const [profile, setProfile] = useState<FamilyProfile>(EMPTY_PROFILE);
  const [loading, setLoading] = useState(true);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<FamilyMemberPreference | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [consent, setConsent] = useState<AiConsent>('unset');
  const [consentLoading, setConsentLoading] = useState(true);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [consentNotice, setConsentNotice] = useState<string | null>(null);
  const [consentModalOpen, setConsentModalOpen] = useState(false);
  const [confirmConsentReset, setConfirmConsentReset] = useState(false);

  const localRead = localStorage.read;
  const consentRead = consentStorage.read;
  useEffect(() => {
    const result = localRead();
    if (result.ok) {
      setProfile(result.value ?? EMPTY_PROFILE);
      setStorageError(null);
    } else {
      setStorageError(result.error);
    }
    setLoading(false);
  }, [localRead]);

  useEffect(() => {
    const result = consentRead();
    if (result.ok) {
      setConsent(result.value ?? 'unset');
      setConsentError(null);
    } else {
      setConsent('unset');
      setConsentError(result.error);
    }
    setConsentLoading(false);
  }, [consentRead]);

  const persist = useCallback(
    (nextProfile: FamilyProfile): boolean => {
      const result =
        mode === 'local' ? localStorage.write(nextProfile) : sessionStorage.write(nextProfile);
      if (!result.ok) {
        setStorageError(result.error);
        setNotice(null);
        return false;
      }
      setProfile(nextProfile);
      setStorageError(null);
      setNotice('Preferences saved on this device.');
      return true;
    },
    [localStorage.write, mode, sessionStorage.write],
  );

  function addMember(preference: Omit<FamilyMemberPreference, 'id'>): boolean {
    const nextProfile = {
      members: [...profile.members, { ...preference, id: createMemberId() }],
    };
    if (persist(nextProfile)) {
      setShowForm(false);
      setEditing(null);
      return true;
    }
    return false;
  }

  function saveEdit(preference: Omit<FamilyMemberPreference, 'id'>): boolean {
    if (!editing) return false;
    const nextProfile = {
      members: profile.members.map((member) =>
        member.id === editing.id ? { ...preference, id: member.id } : member,
      ),
    };
    if (persist(nextProfile)) {
      setEditing(null);
      setShowForm(false);
      return true;
    }
    return false;
  }

  function deleteMember(id: string) {
    const nextProfile = { members: profile.members.filter((member) => member.id !== id) };
    persist(nextProfile);
  }

  function clearSavedProfile() {
    const localResult = localStorage.remove();
    const sessionResult = sessionStorage.remove();
    setConfirmClear(false);
    const failedResult = !localResult.ok ? localResult : !sessionResult.ok ? sessionResult : null;
    if (failedResult) {
      setStorageError(`Could not clear saved profile: ${failedResult.error}`);
      setNotice(null);
      const activeRead = mode === 'local' ? localStorage.read() : sessionStorage.read();
      if (activeRead.ok) setProfile(activeRead.value ?? EMPTY_PROFILE);
      return;
    }
    setProfile(EMPTY_PROFILE);
    setEditing(null);
    setShowForm(false);
    setStorageError(null);
    setNotice('Saved family preferences were cleared from this device.');
  }

  function retryRead() {
    const result = mode === 'local' ? localStorage.read() : sessionStorage.read();
    if (result.ok) {
      setProfile(result.value ?? EMPTY_PROFILE);
      setStorageError(null);
      setNotice(null);
    } else {
      setStorageError(result.error);
    }
  }

  function saveConsent(choice: Exclude<AiConsent, 'unset'>): boolean {
    const result = consentStorage.write(choice);
    if (!result.ok) {
      setConsentError(result.error);
      setConsentNotice(null);
      return false;
    }
    setConsent(choice);
    setConsentError(null);
    setConsentNotice(
      choice === 'allow_ai'
        ? 'AI permission is saved for possible future features. Nothing is sent now.'
        : 'AQI-only mode is saved. Family preferences are not shared.',
    );
    return true;
  }

  function withdrawAiPermission() {
    if (saveConsent('aqi_only')) {
      setConsentNotice('AI permission withdrawn. AQI-only mode is now active.');
    }
  }

  function resetConsentChoice() {
    const result = consentStorage.remove();
    if (!result.ok) {
      setConsentError(result.error);
      setConsentNotice(null);
      return;
    }
    setConsent('unset');
    setConsentError(null);
    setConsentNotice('The saved consent choice was reset. No AI permission is active.');
    setConfirmConsentReset(false);
  }

  function switchStorageMode(nextMode: ProfileStorageMode) {
    if (nextMode === mode || storageError) return;
    const source = mode === 'local' ? localStorage : sessionStorage;
    const destination = nextMode === 'local' ? localStorage : sessionStorage;
    const sourceResult = source.read();
    const destinationResult = destination.read();
    if (!sourceResult.ok || !destinationResult.ok) {
      setStorageError(
        !sourceResult.ok ? sourceResult.error : destinationResult.ok ? null : destinationResult.error,
      );
      return;
    }

    const sourceProfile = sourceResult.value ?? EMPTY_PROFILE;
    const destinationProfile = destinationResult.value ?? EMPTY_PROFILE;
    const merged = mergeProfiles(sourceProfile, destinationProfile);
    if (sourceProfile.members.length > 0) {
      const writeResult = destination.write(merged);
      if (!writeResult.ok) {
        setStorageError(writeResult.error);
        return;
      }
      const removeResult = source.remove();
      if (!removeResult.ok) {
        setMode(nextMode);
        setProfile(merged);
        setStorageError(
          `Preferences were copied, but the previous copy could not be removed: ${removeResult.error}`,
        );
        return;
      }
    }

    setMode(nextMode);
    setProfile(merged);
    setStorageError(null);
    setNotice(
      sourceProfile.members.length > 0 && destinationProfile.members.length > 0
        ? 'Preferences from both storage modes were preserved.'
        : 'Storage mode changed without losing saved preferences.',
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <header className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg sm:p-7">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300">
          Device preferences
        </p>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Family Profile
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
              Save optional age groups and general sensitivities on this device. No names or medical
              details are required.
            </p>
          </div>
          {!loading && !storageError && (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setShowForm(true);
              }}
              className="rounded-xl bg-emerald-400 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-300 focus:outline-none focus:ring-2 focus:ring-emerald-300"
            >
              Add preference
            </button>
          )}
        </div>
      </header>

      <section className="grid gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-5">
        <div>
          <label htmlFor="profile-storage-mode" className="block text-sm font-semibold text-white">
            Profile storage
          </label>
          <p className="mt-1 text-sm text-slate-400">
            Persistent storage stays after browser restarts. Session-only storage is cleared when
            the browser session ends.
          </p>
        </div>
        <select
          id="profile-storage-mode"
          value={mode}
          disabled={loading || Boolean(storageError)}
          onChange={(event) => switchStorageMode(event.target.value as ProfileStorageMode)}
          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/30 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          <option value="local">Persistent on this device</option>
          <option value="session">Session only</option>
        </select>
      </section>

      <section
        aria-labelledby="privacy-center-title"
        className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5"
      >
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sky-300">
            Privacy center
          </p>
          <h2 id="privacy-center-title" className="mt-1 text-lg font-semibold text-white">
            AI privacy and consent
          </h2>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-400">
            Your family preferences stay on this device. This stage does not send profile
            information to Google Gemini or any other service.
          </p>
        </div>

        {consentLoading ? (
          <p role="status" className="text-sm text-slate-300">
            Loading saved privacy choice…
          </p>
        ) : (
          <>
            <p className="rounded-xl border border-slate-700 bg-slate-950/60 p-3 text-sm text-slate-200">
              Current status:{' '}
              <strong>
                {consent === 'allow_ai'
                  ? 'AI permission enabled'
                  : consent === 'aqi_only'
                    ? 'AQI-only mode enabled'
                    : 'Consent not selected'}
              </strong>
            </p>
            {consentError && (
              <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200">
                The saved privacy choice could not be read or updated. No AI permission is active.
                <span className="mt-1 block text-rose-200/80">{consentError}</span>
              </div>
            )}
            {consentNotice && !consentError && (
              <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-200">
                {consentNotice}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setConsentModalOpen(true)}
                className="rounded-xl border border-slate-600 px-3.5 py-2 text-sm font-medium text-slate-100 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-400"
              >
                Review privacy information
              </button>
              <button
                type="button"
                onClick={() => setConsentModalOpen(true)}
                className="rounded-xl bg-sky-400 px-3.5 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-300 focus:outline-none focus:ring-2 focus:ring-sky-300"
              >
                {consent === 'unset' ? 'Choose consent' : 'Change consent'}
              </button>
              {consent === 'allow_ai' && (
                <button
                  type="button"
                  onClick={withdrawAiPermission}
                  className="rounded-xl border border-amber-500/50 px-3.5 py-2 text-sm font-medium text-amber-100 hover:bg-amber-500/10 focus:outline-none focus:ring-2 focus:ring-amber-300"
                >
                  Withdraw AI permission
                </button>
              )}
              {(consent !== 'unset' || consentError) && (
                <button
                  type="button"
                  onClick={() => setConfirmConsentReset(true)}
                  className="rounded-xl border border-slate-700 px-3.5 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400"
                >
                  Reset saved consent choice
                </button>
              )}
            </div>
            {confirmConsentReset && (
              <div
                role="group"
                aria-label="Confirm reset consent"
                className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3"
              >
                <span className="text-sm text-amber-100">
                  Reset only the saved consent choice? Family preferences will remain.
                </span>
                <button
                  type="button"
                  onClick={resetConsentChoice}
                  className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-200"
                >
                  Confirm reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmConsentReset(false)}
                  className="rounded-lg border border-slate-600 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400"
                >
                  Cancel
                </button>
              </div>
            )}
          </>
        )}
      </section>

      <AiConsentModal
        open={consentModalOpen}
        error={consentError}
        onChoose={saveConsent}
        onClose={() => setConsentModalOpen(false)}
      />

      {storageError && (
        <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
          <p>Saved profile storage could not be read or updated.</p>
          <p className="mt-1 text-rose-200/80">{storageError}</p>
          <button
            type="button"
            onClick={retryRead}
            className="mt-3 rounded-lg border border-slate-500 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-300"
          >
            Retry
          </button>
          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="mt-3 ml-2 rounded-lg border border-rose-400/50 px-3 py-1.5 text-xs font-semibold text-rose-100 hover:bg-rose-500/10 focus:outline-none focus:ring-2 focus:ring-rose-300"
            >
              Clear saved profile
            </button>
          ) : (
            <span className="ml-2 inline-flex flex-wrap items-center gap-2">
              <span>Remove this app’s saved family profile?</span>
              <button
                type="button"
                onClick={clearSavedProfile}
                className="rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-300"
              >
                Confirm clear
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded-lg border border-slate-500 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-300"
              >
                Cancel
              </button>
            </span>
          )}
        </div>
      )}
      {notice && !storageError && (
        <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-200">
          {notice}
        </p>
      )}

      {loading ? (
        <p role="status" className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 text-sm text-slate-300">
          Loading saved preferences…
        </p>
      ) : (
        <>
          {(showForm || editing) && (
            <FamilyForm
              key={editing?.id ?? 'new'}
              initialValue={editing}
              onSubmit={editing ? saveEdit : addMember}
              onCancel={
                editing
                  ? () => {
                      setEditing(null);
                      setShowForm(false);
                    }
                  : undefined
              }
            />
          )}
          {!storageError && !showForm && !editing && (
            <FamilyCardList
              profiles={profile.members}
              onAdd={() => setShowForm(true)}
              onEdit={(member) => {
                setShowForm(false);
                setEditing(member);
              }}
              onDelete={deleteMember}
            />
          )}
          {!storageError && (
            <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
              <p className="text-sm text-slate-400">
                {profile.members.length} saved {profile.members.length === 1 ? 'preference' : 'preferences'}
              </p>
              {!confirmClear ? (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="rounded-lg border border-rose-500/40 px-3 py-2 text-sm font-medium text-rose-200 hover:bg-rose-500/10 focus:outline-none focus:ring-2 focus:ring-rose-400"
                >
                  Clear Saved Profile
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Confirm clear saved profile">
                  <span className="text-sm text-rose-200">Clear all saved family preferences?</span>
                  <button
                    type="button"
                    onClick={clearSavedProfile}
                    className="rounded-lg bg-rose-500 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-300"
                  >
                    Confirm clear
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="rounded-lg border border-slate-600 px-3 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
