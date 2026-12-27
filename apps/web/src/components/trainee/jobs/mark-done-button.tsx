'use client';

import { CheckCircle2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { markDoneAction } from '@/app/trainee/jobs/actions';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';

/** T3 "Mark work as done" (FR-HIR-04): the employer is emailed to confirm and pay. */
export function MarkDoneButton({
  taskId,
  title,
  employerName,
}: {
  taskId: string;
  title: string;
  employerName: string;
}) {
  const t = useTranslations('TraineeJobs.markDone');
  const tCommon = useTranslations('Common');
  const toast = useToast();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      setError(null);
      const result = await markDoneAction(taskId);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setOpen(false);
      toast(t('done', { employer: employerName }));
      router.refresh();
    });

  return (
    <>
      <Button type="button" onClick={() => setOpen(true)}>
        <CheckCircle2 className="size-4" strokeWidth={1.75} aria-hidden />
        {t('button')}
      </Button>
      <Dialog
        open={open}
        onClose={() => !pending && setOpen(false)}
        title={t('title', { title })}
        closeLabel={tCommon('close')}
        footer={
          <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              {t('cancel')}
            </Button>
            <Button type="button" onClick={confirm} disabled={pending} aria-busy={pending}>
              {pending ? t('working') : t('confirm')}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-md">
          <p className="text-body-md text-on-surface">{t('text', { employer: employerName })}</p>
          {error ? <Alert tone="error">{error}</Alert> : null}
        </div>
      </Dialog>
    </>
  );
}
