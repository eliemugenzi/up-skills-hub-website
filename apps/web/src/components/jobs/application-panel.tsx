'use client';

import {
  ApplicationStatus,
  formatDate,
  formatRwf,
  type MyApplication,
} from '@up-skills-hub/shared';
import { CheckCircle2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { withdrawAction } from '@/app/(public)/jobs/[id]/actions';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';

const WITHDRAWABLE: string[] = [ApplicationStatus.PENDING, ApplicationStatus.SHORTLISTED];

/**
 * M4 once the trainee has applied (FR-JOB-04): when they applied, what they
 * sent, and Withdraw (with a confirm step) until the employer chooses.
 */
export function ApplicationPanel({
  taskId,
  employer,
  application,
}: {
  taskId: string;
  employer: string;
  application: MyApplication;
}) {
  const t = useTranslations('Jobs.applied');
  const tCommon = useTranslations('Common');
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const canWithdraw = WITHDRAWABLE.includes(application.status);

  const withdraw = () =>
    startTransition(async () => {
      setError(null);
      const result = await withdrawAction(taskId);
      if (!result.ok) {
        setError(result.message);
        setConfirming(false);
        return;
      }
      setConfirming(false);
      router.refresh();
    });

  return (
    <section
      aria-labelledby="application-title"
      className="flex flex-col gap-lg rounded-lg border border-success/30 bg-success-container p-xl"
    >
      <div className="flex items-start gap-md">
        <CheckCircle2
          className="mt-xs size-6 shrink-0 text-success"
          strokeWidth={1.75}
          aria-hidden
        />
        <div className="flex flex-col gap-xs">
          <h2 id="application-title" className="text-h4 text-success">
            {t('title', { date: formatDate(application.appliedAt) })}
          </h2>
          <p className="text-body-sm text-on-surface">{t('body', { employer })}</p>
        </div>
      </div>
      <Badge tone="success" className="self-start">
        {t(`statuses.${application.status}`)}
      </Badge>
      <dl className="flex flex-col gap-sm text-body-sm">
        <div className="flex justify-between gap-md">
          <dt className="text-on-surface-variant">{t('price')}</dt>
          <dd className="text-label text-on-surface tabular-nums">
            {application.proposedPriceRwf ? formatRwf(application.proposedPriceRwf) : t('budget')}
          </dd>
        </div>
        {application.deliveryDays ? (
          <div className="flex justify-between gap-md">
            <dt className="text-on-surface-variant">{t('days')}</dt>
            <dd className="text-label text-on-surface">
              {t('daysValue', { count: application.deliveryDays })}
            </dd>
          </div>
        ) : null}
      </dl>
      <details className="group rounded-md bg-surface p-md">
        <summary className="min-h-11 cursor-pointer content-center rounded-sm text-label text-on-surface focus-ring">
          {t('yourMessage')}
        </summary>
        <p className="whitespace-pre-line pt-sm text-body-sm text-on-surface">
          {application.coverMessage}
        </p>
      </details>
      {error ? <Alert tone="error">{error}</Alert> : null}
      {canWithdraw ? (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="min-h-11 self-center rounded-sm px-sm text-label text-error hover:underline focus-ring"
        >
          {t('withdraw')}
        </button>
      ) : null}
      <Dialog
        open={confirming}
        onClose={() => (pending ? undefined : setConfirming(false))}
        title={t('withdrawTitle')}
        closeLabel={tCommon('close')}
        footer={
          <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setConfirming(false)}
              disabled={pending}
            >
              {t('keep')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={withdraw}
              disabled={pending}
              aria-busy={pending}
            >
              {t('withdrawConfirm')}
            </Button>
          </div>
        }
      >
        <p className="text-body text-on-surface">{t('withdrawBody', { employer })}</p>
      </Dialog>
    </section>
  );
}
