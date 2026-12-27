'use client';

import { BadgeCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { confirmPaymentAction } from '@/app/trainee/jobs/actions';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';

/** T3 "Confirm payment received" (FR-HIR-04): the employer is told by email. */
export function ConfirmPaymentButton({
  taskId,
  employerName,
  amount,
  method,
  date,
}: {
  taskId: string;
  employerName: string;
  amount: string;
  method: string;
  date: string;
}) {
  const t = useTranslations('TraineeJobs.completed');
  const tCommon = useTranslations('Common');
  const toast = useToast();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      setError(null);
      const result = await confirmPaymentAction(taskId);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setOpen(false);
      toast(t('confirmDone', { employer: employerName }));
      router.refresh();
    });

  return (
    <>
      <Button type="button" size="compact" variant="secondary" onClick={() => setOpen(true)}>
        <BadgeCheck className="size-4" strokeWidth={1.75} aria-hidden />
        {t('confirm')}
      </Button>
      <Dialog
        open={open}
        onClose={() => !pending && setOpen(false)}
        title={t('confirmTitle', { amount })}
        closeLabel={tCommon('close')}
        footer={
          <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              {t('confirmCancel')}
            </Button>
            <Button type="button" onClick={confirm} disabled={pending} aria-busy={pending}>
              {pending ? t('confirming') : t('confirmYes')}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-md">
          <p className="text-body-md text-on-surface">
            {t('confirmText', { employer: employerName, amount, method, date })}
          </p>
          {error ? <Alert tone="error">{error}</Alert> : null}
        </div>
      </Dialog>
    </>
  );
}
