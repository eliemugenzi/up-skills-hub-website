'use client';

import { Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { deleteProjectAction, deleteStoryAction } from '@/app/admin/stories/actions';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';

/** AD12 Delete for a story or project, after a confirmation that suggests hiding instead. */
export function DeleteItem({
  kind,
  id,
  name,
  detail,
}: {
  kind: 'story' | 'project';
  id: string;
  name: string;
  /** Shown under the name in the dialog, e.g. "Frontend Development · Published". */
  detail?: string;
}) {
  const t = useTranslations('AdminStories');
  const tc = useTranslations('AdminContent');
  const notify = useToast();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      const result = await (kind === 'story' ? deleteStoryAction(id) : deleteProjectAction(id));
      setOpen(false);
      if (result.ok) notify(t('delete.deleted', { name }), 'success');
      else notify(result.message, 'error');
    });

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="compact"
        className="text-error hover:bg-error-container"
        aria-label={
          kind === 'story'
            ? t('delete.storyFor', { name })
            : t('delete.projectFor', { title: name })
        }
        onClick={() => setOpen(true)}
      >
        <Trash2 className="size-4" strokeWidth={1.75} aria-hidden />
        {t('delete.button')}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={t(kind === 'story' ? 'delete.storyTitle' : 'delete.projectTitle')}
        closeLabel={tc('close')}
        footer={
          <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              {tc('cancel')}
            </Button>
            <Button type="button" variant="destructive" disabled={pending} onClick={confirm}>
              {pending ? tc('working') : t('delete.confirm')}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-md">
          <p className="text-body-md text-on-surface">
            {t(kind === 'story' ? 'delete.storyText' : 'delete.projectText')}
          </p>
          <div className="rounded-md bg-surface-alt p-md">
            <p className="text-label text-on-surface">{name}</p>
            {detail ? <p className="text-body-sm text-on-surface-variant">{detail}</p> : null}
          </div>
        </div>
      </Dialog>
    </>
  );
}
