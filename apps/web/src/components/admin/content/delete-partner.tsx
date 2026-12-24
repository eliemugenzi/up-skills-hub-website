'use client';

import { Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { deletePartnerAction } from '@/app/admin/services/actions';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';

/** AD13 partner Delete, after a confirmation that suggests hiding instead. */
export function DeletePartner({ id, name }: { id: string; name: string }) {
  const t = useTranslations('AdminContent');
  const notify = useToast();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      const result = await deletePartnerAction(id);
      setOpen(false);
      if (result.ok) notify(t('partners.deleted', { name }), 'success');
      else notify(result.message, 'error');
    });

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="compact"
        className="text-error hover:bg-error-container"
        aria-label={t('partners.deleteFor', { name })}
        onClick={() => setOpen(true)}
      >
        <Trash2 className="size-4" strokeWidth={1.75} aria-hidden />
        {t('partners.delete')}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={t('partners.deleteDialog.title', { name })}
        closeLabel={t('close')}
        footer={
          <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              {t('cancel')}
            </Button>
            <Button type="button" variant="destructive" disabled={pending} onClick={confirm}>
              {pending ? t('working') : t('partners.deleteDialog.confirm')}
            </Button>
          </div>
        }
      >
        <p className="text-body-md text-on-surface">{t('partners.deleteDialog.text')}</p>
      </Dialog>
    </>
  );
}
