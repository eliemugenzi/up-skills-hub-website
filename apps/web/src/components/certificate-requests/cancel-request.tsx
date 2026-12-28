'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { cancelRequestAction } from '@/app/trainee/certificates/actions';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';

/** FR-CRT-08: cancel an open request, after a confirmation. */
export function CancelRequest({ id }: { id: string }) {
  const t = useTranslations('CertificateRequests.cancel');
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      const result = await cancelRequestAction(id);
      if (!result.ok) {
        setMessage(result.message || t('failed'));
        return;
      }
      setOpen(false);
      toast(t('done'));
      router.replace(`/trainee/certificates/requests/${id}`);
      router.refresh();
    });

  return (
    <>
      <Button
        variant="ghost"
        className="text-error hover:bg-error-container"
        onClick={() => setOpen(true)}
      >
        {t('button')}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={t('title')}
        closeLabel={t('close')}
        footer={
          <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              {t('keep')}
            </Button>
            <Button
              variant="destructive"
              onClick={confirm}
              disabled={pending}
              aria-busy={pending || undefined}
            >
              {t('confirm')}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-md">
          <p className="text-body-md text-on-surface">{t('text')}</p>
          {message ? <Alert tone="error">{message}</Alert> : null}
        </div>
      </Dialog>
    </>
  );
}
