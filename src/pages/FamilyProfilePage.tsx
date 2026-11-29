import { useCallback, useEffect, useState } from 'react';
import { FamilyCardList } from '../components/family/FamilyCardList';
import { FamilyForm } from '../components/family/FamilyForm';
import { AiConsentModal } from '../components/privacy/AiConsentModal';
import { useDeviceStorage } from '../hooks/useDeviceStorage';
import { useTranslation } from '../hooks/useTranslation';
import { AI_CONSENT_STORAGE_KEY, isAiConsent } from '../services/aiConsent';
import type {
  AiConsent,
  FamilyAgeGroup,
  FamilyMemberPreference,
  FamilyProfile,
  FamilySensitivity,
  ProfileStorageMode,
} from '../types/artech';
import type { Language, TranslationDictionary } from '../i18n/types';

const FAMILY_PROFILE_STORAGE_KEY = 'family-profile';
const EMPTY_PROFILE: FamilyProfile = { members: [] };
type FamilyNotice = 'saved' | 'cleared' | 'modeChanged' | 'merged';
type PrivacyNotice = 'allowSaved' | 'aqiOnlySaved' | 'withdrawn' | 'reset';
const AGE_GROUPS = new Set<FamilyAgeGroup>(['child', 'adult', 'senior']);
const SENSITIVITIES = new Set<FamilySensitivity>(['respiratory', 'heart']);
const PROFILE_FIELDS = new Set(['members']);
const MEMBER_FIELDS = new Set(['id', 'label', 'ageGroup', 'sensitivities']);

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

function getStorageErrorMessage(
  message: string,
  labels: TranslationDictionary['family']['storage']['errors'],
): string {
  const knownErrors: Record<string, string> = {
    'Browser storage is unavailable outside a browser.': labels.browserUnavailable,
    'Stored value does not match the expected data shape.': labels.invalidStoredShape,
    'Stored value contains invalid JSON.': labels.invalidJson,
    'Write blocked after a read error. Remove or clear the stored value first.':
      labels.blockedWrite,
    'Value does not match the expected data shape.': labels.invalidWriteShape,
    'Browser storage could not be read.': labels.readFailed,
    'Browser storage could not be written.': labels.writeFailed,
    'Browser storage could not remove the value.': labels.removeFailed,
    'Browser storage could not be cleared.': labels.clearFailed,
  };
  const clearPrefix = 'Could not clear saved profile: ';
  const copiedPrefix =
    'Preferences were copied, but the previous copy could not be removed: ';

  if (message.startsWith(clearPrefix)) {
    return `${labels.clearProfileFailed} ${getStorageErrorMessage(
      message.slice(clearPrefix.length),
      labels,
    )}`;
  }
  if (message.startsWith(copiedPrefix)) {
    return `${labels.copiedButNotRemoved} ${getStorageErrorMessage(
      message.slice(copiedPrefix.length),
      labels,
    )}`;
  }
  if (message.startsWith('Storage key')) return labels.invalidKey;
  return knownErrors[message] ?? labels.unknown;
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

export function FamilyProfilePage({
  lang,
  onConsentChange,
}: {
  lang: Language;
  onConsentChange?: (consent: AiConsent) => void;
}) {
  const t = useTranslation(lang);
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
  const [notice, setNotice] = useState<FamilyNotice | null>(null);
  const [editing, setEditing] = useState<FamilyMemberPreference | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [consent, setConsent] = useState<AiConsent>('unset');
  const [consentLoading, setConsentLoading] = useState(true);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [consentNotice, setConsentNotice] = useState<PrivacyNotice | null>(null);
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
    const savedConsent = result.ok ? result.value ?? 'unset' : 'unset';
    if (result.ok) {
      setConsent(savedConsent);
      setConsentError(null);
    } else {
      setConsent(savedConsent);
      setConsentError(result.error);
    }
    onConsentChange?.(savedConsent);
    setConsentLoading(false);
  }, [consentRead, onConsentChange]);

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
      setNotice('saved');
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
    setNotice('cleared');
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
    onConsentChange?.(choice);
    setConsentError(null);
    setConsentNotice(choice === 'allow_ai' ? 'allowSaved' : 'aqiOnlySaved');
    return true;
  }

  function withdrawAiPermission() {
    if (saveConsent('aqi_only')) {
      setConsentNotice('withdrawn');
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
    onConsentChange?.('unset');
    setConsentError(null);
    setConsentNotice('reset');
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
        ? 'merged'
        : 'modeChanged',
    );
  }

  const consentStatusLabel: Record<AiConsent, string> = {
    unset: t.privacy.center.statusUnset,
    allow_ai: t.privacy.center.statusAllowAi,
    aqi_only: t.privacy.center.statusAqiOnly,
  };
  const profileStorageErrorText = storageError
    ? getStorageErrorMessage(storageError, t.family.storage.errors)
    : null;
  const consentStorageErrorText = consentError
    ? getStorageErrorMessage(consentError, t.family.storage.errors)
    : null;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <header className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg sm:p-7">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300">
          {t.family.page.eyebrow}
        </p>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {t.family.page.title}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
              {t.family.page.description}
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
              {t.family.page.addPreference}
            </button>
          )}
        </div>
      </header>

      <section className="grid gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-5">
        <div>
          <label htmlFor="profile-storage-mode" className="block text-sm font-semibold text-white">
            {t.family.storage.label}
          </label>
          <p className="mt-1 text-sm text-slate-400">
            {t.family.storage.explanation}
          </p>
        </div>
        <select
          id="profile-storage-mode"
          value={mode}
          disabled={loading || Boolean(storageError)}
          onChange={(event) => switchStorageMode(event.target.value as ProfileStorageMode)}
          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/30 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          <option value="local">{t.family.storage.persistentOption}</option>
          <option value="session">{t.family.storage.sessionOption}</option>
        </select>
      </section>

      <section
        aria-labelledby="privacy-center-title"
        className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5"
      >
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sky-300">
            {t.privacy.center.eyebrow}
          </p>
          <h2 id="privacy-center-title" className="mt-1 text-lg font-semibold text-white">
            {t.privacy.center.title}
          </h2>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-400">
            {t.privacy.center.description}
          </p>
        </div>

        {consentLoading ? (
          <p role="status" className="text-sm text-slate-300">
            {t.privacy.center.loading}
          </p>
        ) : (
          <>
            <p className="rounded-xl border border-slate-700 bg-slate-950/60 p-3 text-sm text-slate-200">
              {t.privacy.center.statusLabel}{' '}
              <strong>{consentStatusLabel[consent]}</strong>
            </p>
            {consentError && (
              <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200">
                {t.privacy.center.storageError} {t.privacy.center.noPermissionActive}
                <span className="mt-1 block text-rose-200/80">
                  {consentStorageErrorText}
                </span>
              </div>
            )}
            {consentNotice && !consentError && (
              <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-200">
                {t.privacy.center.notices[consentNotice]}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setConsentModalOpen(true)}
                className="rounded-xl border border-slate-600 px-3.5 py-2 text-sm font-medium text-slate-100 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-400"
              >
                {t.privacy.center.reviewInformation}
              </button>
              <button
                type="button"
                onClick={() => setConsentModalOpen(true)}
                className="rounded-xl bg-sky-400 px-3.5 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-300 focus:outline-none focus:ring-2 focus:ring-sky-300"
              >
                {consent === 'unset'
                  ? t.privacy.center.chooseConsent
                  : t.privacy.center.changeConsent}
              </button>
              {consent === 'allow_ai' && (
                <button
                  type="button"
                  onClick={withdrawAiPermission}
                  className="rounded-xl border border-amber-500/50 px-3.5 py-2 text-sm font-medium text-amber-100 hover:bg-amber-500/10 focus:outline-none focus:ring-2 focus:ring-amber-300"
                >
                  {t.privacy.center.withdrawPermission}
                </button>
              )}
              {(consent !== 'unset' || consentError) && (
                <button
                  type="button"
                  onClick={() => setConfirmConsentReset(true)}
                  className="rounded-xl border border-slate-700 px-3.5 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400"
                >
                  {t.privacy.center.resetChoice}
                </button>
              )}
            </div>
            {confirmConsentReset && (
              <div
                role="group"
                aria-label={t.privacy.center.resetChoice}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3"
              >
                <span className="text-sm text-amber-100">
                  {t.privacy.center.resetConfirmation}
                </span>
                <button
                  type="button"
                  onClick={resetConsentChoice}
                  className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-200"
                >
                  {t.privacy.center.confirmReset}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmConsentReset(false)}
                  className="rounded-lg border border-slate-600 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400"
                >
                  {t.privacy.center.cancel}
                </button>
              </div>
            )}
          </>
        )}
      </section>

      <AiConsentModal
        open={consentModalOpen}
        error={consentStorageErrorText}
        onChoose={saveConsent}
        onClose={() => setConsentModalOpen(false)}
        labels={t.privacy.modal}
      />

      {storageError && (
        <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
          <p>{t.family.storage.errors.storageErrorTitle}</p>
          <p className="mt-1 text-rose-200/80">{profileStorageErrorText}</p>
          <button
            type="button"
            onClick={retryRead}
            className="mt-3 rounded-lg border border-slate-500 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-300"
          >
            {t.family.storage.retry}
          </button>
          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="mt-3 ms-2 rounded-lg border border-rose-400/50 px-3 py-1.5 text-xs font-semibold text-rose-100 hover:bg-rose-500/10 focus:outline-none focus:ring-2 focus:ring-rose-300"
            >
              {t.family.storage.clearSavedProfile}
            </button>
          ) : (
            <span className="ms-2 inline-flex flex-wrap items-center gap-2">
              <span>{t.family.storage.clearStorageErrorConfirmation}</span>
              <button
                type="button"
                onClick={clearSavedProfile}
                className="rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-300"
              >
                {t.family.storage.confirmClear}
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded-lg border border-slate-500 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-300"
              >
                {t.family.form.cancel}
              </button>
            </span>
          )}
        </div>
      )}
      {notice && !storageError && (
        <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-200">
          {t.family.storage.notices[notice]}
        </p>
      )}

      {loading ? (
        <p role="status" className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 text-sm text-slate-300">
          {t.family.page.loading}
        </p>
      ) : (
        <>
          {(showForm || editing) && (
            <FamilyForm
              key={editing?.id ?? 'new'}
              initialValue={editing}
              onSubmit={editing ? saveEdit : addMember}
              labels={t.family.form}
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
              labels={t.family.cards}
              ageGroups={t.family.form.ageGroups}
              sensitivities={t.family.form.sensitivityNames}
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
                {(profile.members.length === 1
                  ? t.family.storage.singularCount
                  : t.family.storage.pluralCount
                ).replace('{count}', String(profile.members.length))}
              </p>
              {!confirmClear ? (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="rounded-lg border border-rose-500/40 px-3 py-2 text-sm font-medium text-rose-200 hover:bg-rose-500/10 focus:outline-none focus:ring-2 focus:ring-rose-400"
                >
                  {t.family.storage.clearSavedProfile}
                </button>
              ) : (
                <div
                  className="flex flex-wrap items-center gap-2"
                  role="group"
                  aria-label={t.family.storage.clearSavedProfile}
                >
                  <span className="text-sm text-rose-200">
                    {t.family.storage.clearConfirmation}
                  </span>
                  <button
                    type="button"
                    onClick={clearSavedProfile}
                    className="rounded-lg bg-rose-500 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-300"
                  >
                    {t.family.storage.confirmClear}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="rounded-lg border border-slate-600 px-3 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400"
                  >
                    {t.family.form.cancel}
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
