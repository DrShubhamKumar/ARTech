import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FamilyForm } from '../../src/components/family/FamilyForm';
import { en } from '../../src/i18n/en';
import { hi } from '../../src/i18n/hi';
import type { FamilyMemberPreference } from '../../src/types/artech';

describe('FamilyForm', () => {
  it('adds a profile with an optional label and no age group or sensitivities', () => {
    const onSubmit = vi.fn();
    render(<FamilyForm onSubmit={onSubmit} labels={en.family.form} />);

    fireEvent.change(screen.getByLabelText('Optional label'), {
      target: { value: 'Child' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add Family Member' }));

    expect(onSubmit).toHaveBeenCalledWith({ label: 'Child' });
  });

  it('allows an empty label, age group, and sensitivity selection', () => {
    const onSubmit = vi.fn();
    render(<FamilyForm onSubmit={onSubmit} labels={en.family.form} />);

    fireEvent.click(screen.getByRole('button', { name: 'Add Family Member' }));
    expect(onSubmit).toHaveBeenCalledWith({});
  });

  it('saves an age group and multiple sensitivity selections', () => {
    const onSubmit = vi.fn();
    render(<FamilyForm onSubmit={onSubmit} labels={en.family.form} />);

    fireEvent.change(screen.getByLabelText('Age group (optional)'), {
      target: { value: 'senior' },
    });
    fireEvent.click(screen.getByLabelText('Respiratory sensitivity'));
    fireEvent.click(screen.getByLabelText('Heart sensitivity'));
    fireEvent.click(screen.getByRole('button', { name: 'Add Family Member' }));

    expect(onSubmit).toHaveBeenCalledWith({
      ageGroup: 'senior',
      sensitivities: ['respiratory', 'heart'],
    });
  });

  it('edits a profile without discarding existing values', () => {
    const onSubmit = vi.fn();
    const initialValue: FamilyMemberPreference = {
      id: 'opaque-id',
      label: 'Parent',
      ageGroup: 'adult',
      sensitivities: ['heart'],
    };
    render(
      <FamilyForm
        initialValue={initialValue}
        onSubmit={onSubmit}
        onCancel={vi.fn()}
        labels={en.family.form}
      />,
    );

    fireEvent.change(screen.getByLabelText('Optional label'), {
      target: { value: 'Adult' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

    expect(onSubmit).toHaveBeenCalledWith({
      label: 'Adult',
      ageGroup: 'adult',
      sensitivities: ['heart'],
    });
  });

  it('cancels edit mode without submitting changes', () => {
    const onSubmit = vi.fn();
    const onCancel = vi.fn();
    render(
      <FamilyForm
        initialValue={{ id: 'opaque-id', label: 'Child', sensitivities: ['respiratory'] }}
        onSubmit={onSubmit}
        onCancel={onCancel}
        labels={en.family.form}
      />,
    );

    fireEvent.change(screen.getByLabelText('Optional label'), {
      target: { value: 'Changed' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onCancel).toHaveBeenCalledOnce();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('prevents a second submit while the first save is unresolved', () => {
    let finishSave: ((saved: boolean) => void) | undefined;
    const onSubmit = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          finishSave = resolve;
        }),
    );
    render(<FamilyForm onSubmit={onSubmit} labels={en.family.form} />);

    const submit = screen.getByRole('button', { name: 'Add Family Member' });
    fireEvent.click(submit);
    fireEvent.click(submit);

    expect(onSubmit).toHaveBeenCalledOnce();
    finishSave?.(false);
  });

  it('renders validation messages in the selected language', () => {
    const onSubmit = vi.fn();
    render(<FamilyForm onSubmit={onSubmit} labels={hi.family.form} />);

    fireEvent.change(screen.getByLabelText('वैकल्पिक लेबल'), {
      target: { value: 'क'.repeat(61) },
    });
    fireEvent.click(screen.getByRole('button', { name: 'परिवार सदस्य जोड़ें' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'लेबल 60 अक्षरों या उससे कम का होना चाहिए।',
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
