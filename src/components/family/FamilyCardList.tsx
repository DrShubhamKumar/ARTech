import { useState } from 'react';
import { Pencil, Plus, Trash2, Users } from 'lucide-react';
import type { FamilyMemberPreference } from '../../types/artech';
import type { TranslationDictionary } from '../../i18n/types';

interface FamilyCardListProps {
  profiles: FamilyMemberPreference[];
  onEdit: (profile: FamilyMemberPreference) => void;
  onDelete: (id: string) => void;
  onAdd: () => void;
  labels: TranslationDictionary['family']['cards'];
  ageGroups: TranslationDictionary['family']['form']['ageGroups'];
  sensitivities: TranslationDictionary['family']['form']['sensitivityNames'];
}

export function FamilyCardList({
  profiles,
  onEdit,
  onDelete,
  onAdd,
  labels,
  ageGroups,
  sensitivities,
}: FamilyCardListProps) {
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  function confirmDelete(profile: FamilyMemberPreference) {
    setPendingDeleteId(null);
    onDelete(profile.id);
  }

  if (profiles.length === 0) {
    return (
      <section className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/50 px-5 py-10 text-center">
        <Users className="mx-auto h-8 w-8 text-slate-500" aria-hidden="true" />
        <h2 className="mt-3 text-base font-semibold text-white">{labels.emptyTitle}</h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-slate-400">
          {labels.emptyDescription}
        </p>
        <button
          type="button"
          onClick={onAdd}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-300 focus:outline-none focus:ring-2 focus:ring-emerald-300"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {labels.addButton}
        </button>
      </section>
    );
  }

  return (
    <section
      aria-label={labels.savedProfilesLabel}
      className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
    >
      {profiles.map((profile) => {
        const displayName = profile.label?.trim() || labels.defaultMember;

        return (
          <article
            key={profile.id}
            className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 shadow-lg"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="truncate text-base font-semibold text-white">{displayName}</h2>
                {profile.ageGroup && (
                  <p className="mt-1 text-sm text-slate-400">
                    {labels.ageGroupPrefix} {ageGroups[profile.ageGroup]}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  onClick={() => onEdit(profile)}
                  aria-label={labels.editMember.replace('{label}', displayName)}
                  className="rounded-lg p-2 text-slate-300 hover:bg-slate-800 hover:text-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setPendingDeleteId(profile.id)}
                  aria-label={labels.deleteMember.replace('{label}', displayName)}
                  className="rounded-lg p-2 text-rose-300 hover:bg-rose-500/10 hover:text-rose-200 focus:outline-none focus:ring-2 focus:ring-rose-400"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {profile.sensitivities && profile.sensitivities.length > 0 ? (
              <ul
                className="mt-4 flex flex-wrap gap-2"
                aria-label={labels.sensitivityListLabel}
              >
                {profile.sensitivities.map((sensitivity) => (
                  <li
                    key={sensitivity}
                    className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-200"
                  >
                    {sensitivities[sensitivity]}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-sm text-slate-500">{labels.noSensitivities}</p>
            )}

            {pendingDeleteId === profile.id && (
              <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3">
                <p className="text-sm text-rose-100">{labels.deleteConfirmation}</p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => confirmDelete(profile)}
                    className="rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-300"
                  >
                    {labels.confirmDelete}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDeleteId(null)}
                    className="rounded-lg border border-slate-600 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400"
                  >
                    {labels.cancel}
                  </button>
                </div>
              </div>
            )}
          </article>
        );
      })}
    </section>
  );
}
