import { useEffect, useRef, useState, type FormEvent } from 'react';
import type {
  FamilyAgeGroup,
  FamilyMemberPreference,
  FamilySensitivity,
} from '../../types/artech';

interface FamilyFormProps {
  initialValue?: FamilyMemberPreference | null;
  onSubmit: (
    preference: Omit<FamilyMemberPreference, 'id'>,
  ) => void | boolean | Promise<void | boolean>;
  onCancel?: () => void;
}

const AGE_GROUPS: { value: FamilyAgeGroup; label: string }[] = [
  { value: 'child', label: 'Child' },
  { value: 'adult', label: 'Adult' },
  { value: 'senior', label: 'Senior' },
];

const SENSITIVITIES: { value: FamilySensitivity; label: string }[] = [
  { value: 'respiratory', label: 'Respiratory sensitivity' },
  { value: 'heart', label: 'Heart sensitivity' },
];

export function FamilyForm({ initialValue = null, onSubmit, onCancel }: FamilyFormProps) {
  const [label, setLabel] = useState(initialValue?.label ?? '');
  const [ageGroup, setAgeGroup] = useState<FamilyAgeGroup | ''>(
    initialValue?.ageGroup ?? '',
  );
  const [sensitivities, setSensitivities] = useState<FamilySensitivity[]>(
    initialValue?.sensitivities ?? [],
  );
  const [validationMessage, setValidationMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const editing = initialValue !== null;

  useEffect(() => {
    setLabel(initialValue?.label ?? '');
    setAgeGroup(initialValue?.ageGroup ?? '');
    setSensitivities(initialValue?.sensitivities ?? []);
    setValidationMessage(null);
  }, [initialValue]);

  function toggleSensitivity(sensitivity: FamilySensitivity, checked: boolean) {
    setSensitivities((current) =>
      checked
        ? current.includes(sensitivity)
          ? current
          : [...current, sensitivity]
        : current.filter((value) => value !== sensitivity),
    );
  }

  function releaseSubmission() {
    submittingRef.current = false;
    setSubmitting(false);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;

    const trimmedLabel = label.trim();
    if (trimmedLabel.length > 60) {
      setValidationMessage('Label must be 60 characters or fewer.');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setValidationMessage(null);
    try {
      const result = onSubmit({
        ...(trimmedLabel ? { label: trimmedLabel } : {}),
        ...(ageGroup ? { ageGroup } : {}),
        ...(sensitivities.length > 0 ? { sensitivities } : {}),
      });
      void Promise.resolve(result).then(
        (saved) => {
          if (saved === false) releaseSubmission();
        },
        () => {
          setValidationMessage('Unable to save this preference. Please try again.');
          releaseSubmission();
        },
      );
    } catch {
      setValidationMessage('Unable to save this preference. Please try again.');
      releaseSubmission();
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg sm:p-6"
      aria-label={editing ? 'Edit family member preference' : 'Add family member preference'}
    >
      <div>
        <h2 className="text-lg font-semibold text-white">
          {editing ? 'Edit preference' : 'Add a family preference'}
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          These optional preferences stay on this device.
        </p>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="family-label" className="block text-sm font-medium text-slate-200">
          Optional label
        </label>
        <input
          id="family-label"
          type="text"
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          maxLength={60}
          placeholder="e.g. Child, Father, Mother"
          autoComplete="off"
          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/30"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="family-age-group" className="block text-sm font-medium text-slate-200">
          Age group <span className="font-normal text-slate-500">(optional)</span>
        </label>
        <select
          id="family-age-group"
          value={ageGroup}
          onChange={(event) => setAgeGroup(event.target.value as FamilyAgeGroup | '')}
          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/30"
        >
          <option value="">No age group selected</option>
          {AGE_GROUPS.map((group) => (
            <option key={group.value} value={group.value}>
              {group.label}
            </option>
          ))}
        </select>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-slate-200">
          General sensitivities <span className="font-normal text-slate-500">(optional)</span>
        </legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {SENSITIVITIES.map((sensitivity) => (
            <label
              key={sensitivity.value}
              className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-3 text-sm text-slate-200 hover:border-slate-600 focus-within:ring-2 focus-within:ring-emerald-400/50"
            >
              <input
                type="checkbox"
                checked={sensitivities.includes(sensitivity.value)}
                onChange={(event) =>
                  toggleSensitivity(sensitivity.value, event.target.checked)
                }
                className="h-4 w-4 accent-emerald-400"
              />
              {sensitivity.label}
            </label>
          ))}
        </div>
      </fieldset>

      {validationMessage && (
        <p role="alert" className="text-sm text-rose-300">
          {validationMessage}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={submitting}
          className="rounded-xl bg-emerald-400 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-300 focus:outline-none focus:ring-2 focus:ring-emerald-300 focus:ring-offset-2 focus:ring-offset-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? 'Saving…' : editing ? 'Save Changes' : 'Add Family Member'}
        </button>
        {editing && onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
