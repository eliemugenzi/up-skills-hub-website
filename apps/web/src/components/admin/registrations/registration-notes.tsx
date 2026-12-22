'use client';

import { REGISTRATION_NOTES_MAX } from '@up-skills-hub/shared';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { saveNotesAction } from '@/app/admin/registrations/actions';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/input';

/** Ad7 "Internal notes": staff-only text, saved with its own button. */
export function RegistrationNotes({
  registrationId,
  initial,
}: {
  registrationId: string;
  initial: string | null;
}) {
  const t = useTranslations('AdminRegistrations');
  const [value, setValue] = useState(initial ?? '');
  const [saved, setSaved] = useState(initial ?? '');
  const [justSaved, setJustSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const id = `notes-${registrationId}`;
  const changed = value.trim() !== saved.trim();

  const save = () =>
    startTransition(async () => {
      setError(null);
      const result = await saveNotesAction(registrationId, { notes: value });
      if (result.ok) {
        setSaved(value);
        setJustSaved(true);
      } else setError(result.fieldErrors?.notes ?? result.message);
    });

  return (
    <div className="flex flex-col gap-sm">
      <Field id={id} label={t('notes.label')} helper={t('notes.helper')} error={error ?? undefined}>
        <Textarea
          id={id}
          rows={3}
          maxLength={REGISTRATION_NOTES_MAX}
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setJustSaved(false);
          }}
          placeholder={t('notes.placeholder')}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-helper${error ? ` ${id}-error` : ''}`}
        />
      </Field>
      <div className="flex items-center justify-end gap-md">
        <p role="status" className="text-caption text-success">
          {justSaved && !changed && !pending ? t('notes.saved') : ''}
        </p>
        <Button
          type="button"
          variant="secondary"
          size="compact"
          disabled={!changed || pending}
          onClick={save}
        >
          {pending ? t('notes.saving') : t('notes.save')}
        </Button>
      </div>
    </div>
  );
}
