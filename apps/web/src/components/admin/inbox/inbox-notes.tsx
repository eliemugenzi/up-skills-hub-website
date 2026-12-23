'use client';

import { INBOX_NOTE_MAX, type InboxNote } from '@up-skills-hub/shared';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { addInboxNoteAction } from '@/app/admin/inbox/actions';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

/**
 * AD10 internal notes: the list (oldest first) and a box to add one. The
 * page refreshes after saving, so the new note comes from the API.
 */
export function InboxNotes({ id, notes }: { id: string; notes: (InboxNote & { when: string })[] }) {
  const t = useTranslations('AdminInbox.detail');
  const notify = useToast();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const fieldId = `inbox-note-${id}`;

  const save = () =>
    startTransition(async () => {
      setError(null);
      const result = await addInboxNoteAction(id, { body: value });
      if (result.ok) {
        setValue('');
        notify(t('noteSaved'), 'success');
      } else setError(result.fieldErrors?.body ?? result.message);
    });

  return (
    <div className="flex flex-col gap-md">
      {notes.length ? (
        <ol className="flex flex-col gap-md">
          {notes.map((note) => (
            <li key={note.id} className="flex flex-col gap-xs rounded-md bg-surface-alt p-md">
              <span className="flex flex-wrap items-baseline gap-sm text-caption text-on-surface-variant">
                <span className="text-label text-on-surface">
                  {note.author ?? t('unknownAuthor')}
                </span>
                <span>{note.when}</span>
              </span>
              <p className="text-body-sm whitespace-pre-line text-on-surface">{note.body}</p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-body-sm text-on-surface-variant">{t('noNotes')}</p>
      )}
      <Field
        id={fieldId}
        label={t('noteLabel')}
        helper={t('notesHelper')}
        error={error ?? undefined}
      >
        <Textarea
          id={fieldId}
          rows={3}
          maxLength={INBOX_NOTE_MAX}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={t('notePlaceholder')}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${fieldId}-helper${error ? ` ${fieldId}-error` : ''}`}
        />
      </Field>
      <div className="flex justify-end">
        <Button
          type="button"
          variant="secondary"
          size="compact"
          disabled={!value.trim() || pending}
          onClick={save}
        >
          {pending ? t('savingNote') : t('saveNote')}
        </Button>
      </div>
    </div>
  );
}
