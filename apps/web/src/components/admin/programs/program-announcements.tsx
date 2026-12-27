'use client';

import {
  ANNOUNCEMENT_BODY_MAX,
  ANNOUNCEMENT_TITLE_MAX,
  formatDate,
  type ProgramAnnouncement,
} from '@up-skills-hub/shared';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { createAnnouncementAction, deleteAnnouncementAction } from '@/app/admin/programs/actions';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';

/**
 * T7 announcements (FR-TRN-01): short notices for the program's active
 * trainees, shown on their My program page (no email). Newest first.
 */
export function ProgramAnnouncements({
  programId,
  announcements,
}: {
  programId: string;
  announcements: ProgramAnnouncement[];
}) {
  const t = useTranslations('AdminPrograms.announcements');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const post = () =>
    startTransition(async () => {
      setErrors({});
      setMessage(null);
      const result = await createAnnouncementAction(programId, { title, body });
      if (result.ok) {
        setTitle('');
        setBody('');
        setMessage({ tone: 'success', text: t('posted') });
      } else {
        setErrors(result.fieldErrors ?? {});
        if (!result.fieldErrors) setMessage({ tone: 'error', text: result.message });
      }
    });

  const remove = (item: ProgramAnnouncement) =>
    startTransition(async () => {
      if (!window.confirm(t('removeConfirm', { title: item.title }))) return;
      setMessage(null);
      const result = await deleteAnnouncementAction(programId, item.id);
      if (!result.ok) setMessage({ tone: 'error', text: result.message });
    });

  return (
    <section
      aria-labelledby="announcements-title"
      className="flex flex-col gap-lg rounded-lg border border-outline bg-surface p-lg sm:p-xl"
    >
      <div className="flex flex-col gap-xs">
        <h2 id="announcements-title" className="text-h4 text-on-surface">
          {t('title')}
        </h2>
        <p className="text-body-sm text-on-surface-variant">{t('intro')}</p>
      </div>
      {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}
      <div className="flex flex-col gap-md">
        <Field id="announcement-title" label={t('titleLabel')} required error={errors.title}>
          <Input
            id="announcement-title"
            value={title}
            maxLength={ANNOUNCEMENT_TITLE_MAX}
            onChange={(event) => setTitle(event.target.value)}
            aria-invalid={Boolean(errors.title)}
          />
        </Field>
        <Field
          id="announcement-body"
          label={t('bodyLabel')}
          required
          helper={t('bodyHelp', { count: body.length, max: ANNOUNCEMENT_BODY_MAX })}
          error={errors.body}
        >
          <Textarea
            id="announcement-body"
            rows={4}
            value={body}
            maxLength={ANNOUNCEMENT_BODY_MAX}
            onChange={(event) => setBody(event.target.value)}
            aria-invalid={Boolean(errors.body)}
          />
        </Field>
        <Button
          type="button"
          variant="secondary"
          onClick={post}
          disabled={pending}
          className="self-start"
        >
          {t('post')}
        </Button>
      </div>
      {announcements.length ? (
        <ul className="flex flex-col divide-y divide-outline border-t border-outline">
          {announcements.map((item) => (
            <li
              key={item.id}
              className="flex flex-col gap-xs py-md sm:flex-row sm:items-start sm:justify-between sm:gap-lg"
            >
              <div className="flex min-w-0 flex-col gap-xs">
                <h3 className="text-label text-on-surface">{item.title}</h3>
                <p className="text-body-sm whitespace-pre-line text-on-surface-variant">
                  {item.body}
                </p>
                <span className="text-caption text-on-surface-variant">
                  {t('postedOn', { date: formatDate(item.publishedAt) })}
                </span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="compact"
                disabled={pending}
                onClick={() => remove(item)}
                aria-label={t('removeFor', { title: item.title })}
                className="self-start"
              >
                {t('remove')}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-body-sm text-on-surface-variant">{t('empty')}</p>
      )}
    </section>
  );
}
