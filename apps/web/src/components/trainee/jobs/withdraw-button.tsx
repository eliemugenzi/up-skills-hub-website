'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { withdrawFromMyJobsAction } from '@/app/trainee/jobs/actions';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';

/** T3 "Withdraw" with a confirm step (FR-TRN-04): only before the employer decides. */
export function WithdrawButton({ taskId, title }: { taskId: string; title: string }) {
  const t = useTranslations('TraineeJobs.withdraw');
  const tCommon = useTranslations('Common');
  const toast = useToast();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      setError(null);
      const result = await withdrawFromMyJobsAction(taskId);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setOpen(false);
      toast(t('done', { title }));
      router.refresh();
    });

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t('labelFor', { title })}
        className="inline-flex min-h-11 items-center rounded-md px-sm text-label text-error hover:underline focus-ring"
      >
        {t('button')}
      </button>
      <Dialog
        open={open}
        onClose={() => !pending && setOpen(false)}
        title={t('title', { title })}
        closeLabel={tCommon('close')}
        footer={
          <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              {t('keep')}
            </Button>
            <Button type="button" variant="destructive" onClick={confirm} disabled={pending}>
              {pending ? t('working') : t('confirm')}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-md">
          <p className="text-body-md text-on-surface">{t('text')}</p>
          {error ? <Alert tone="error">{error}</Alert> : null}
        </div>
      </Dialog>
    </>
  );
}
