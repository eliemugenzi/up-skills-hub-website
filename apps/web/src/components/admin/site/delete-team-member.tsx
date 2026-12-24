'use client';

import { Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { deleteTeamMemberAction } from '@/app/admin/content/actions';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';

/** AD9 team member Delete, after a confirmation that suggests hiding instead. */
export function DeleteTeamMember({ id, name }: { id: string; name: string }) {
  const t = useTranslations('AdminSite');
  const tc = useTranslations('AdminContent');
  const notify = useToast();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      const result = await deleteTeamMemberAction(id);
      setOpen(false);
      if (result.ok) notify(t('team.deleted', { name }), 'success');
      else notify(result.message, 'error');
    });

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="compact"
        className="text-error hover:bg-error-container"
        aria-label={t('team.deleteFor', { name })}
        onClick={() => setOpen(true)}
      >
        <Trash2 className="size-4" strokeWidth={1.75} aria-hidden />
        {t('team.delete')}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={t('team.deleteDialog.title', { name })}
        closeLabel={tc('close')}
        footer={
          <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              {tc('cancel')}
            </Button>
            <Button type="button" variant="destructive" disabled={pending} onClick={confirm}>
              {pending ? tc('working') : t('team.deleteDialog.confirm')}
            </Button>
          </div>
        }
      >
        <p className="text-body-md text-on-surface">{t('team.deleteDialog.text')}</p>
      </Dialog>
    </>
  );
}
