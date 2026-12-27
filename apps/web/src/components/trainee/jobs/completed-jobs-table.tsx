import { formatDate, formatRwf, type TraineeCompletedJob } from '@up-skills-hub/shared';
import { BadgeCheck, Star } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { ButtonLink } from '@/components/ui/button';
import { Stars } from '@/components/ui/stars';
import { OpenDisputeButton } from '@/components/disputes/open-dispute-button';
import { ConfirmPaymentButton } from './confirm-payment-button';

/**
 * T3 Completed (FR-TRN-05, FR-HIR-04, FR-HIR-05): each completed task with
 * the payment the employer recorded, "Confirm payment received" until the
 * trainee confirms it, and "Rate" while the 14-day window is open.
 */
export async function CompletedJobsTable({ jobs }: { jobs: TraineeCompletedJob[] }) {
  const t = await getTranslations('TraineeJobs.completed');
  return (
    <ul className="flex flex-col divide-y divide-outline rounded-lg border border-outline bg-surface">
      {jobs.map((job) => {
        const method = job.payment ? t(`methods.${job.payment.method}` as 'methods.CASH') : '';
        return (
          <li
            key={job.taskId}
            className="grid grid-cols-[minmax(0,1fr)] gap-sm p-md lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] lg:items-center"
          >
            <div className="flex flex-col gap-xs">
              <Link
                href={`/jobs/${job.taskId}`}
                className="inline-flex min-h-11 items-center self-start rounded-sm text-label font-semibold text-on-surface hover:text-primary hover:underline focus-ring"
              >
                {job.title}
              </Link>
              <p className="text-caption text-on-surface-variant">
                {job.employerName} · {t('completedOn', { date: formatDate(job.completedAt) })}
              </p>
              <p className="text-caption text-on-surface-variant">
                {job.payment
                  ? t('paid', {
                      employer: job.employerName,
                      amount: formatRwf(job.payment.amountRwf),
                      method,
                      date: formatDate(job.payment.paidOn),
                    })
                  : t('notRecorded')}
              </p>
            </div>
            <p className="text-body-sm font-semibold text-on-surface tabular-nums">
              <span className="sr-only">{t('amount')}: </span>
              {formatRwf(job.agreedBudgetRwf)}
            </p>
            <div className="flex flex-wrap items-center gap-sm lg:justify-end">
              {job.payment?.confirmedAt ? (
                <span className="inline-flex items-center gap-xs text-caption font-semibold text-success">
                  <BadgeCheck className="size-4" strokeWidth={1.75} aria-hidden />
                  {t('confirmed')}
                </span>
              ) : job.payment ? (
                <ConfirmPaymentButton
                  taskId={job.taskId}
                  employerName={job.employerName}
                  amount={formatRwf(job.payment.amountRwf)}
                  method={method}
                  date={formatDate(job.payment.paidOn)}
                />
              ) : null}
              {job.myStars ? (
                <span className="inline-flex items-center gap-xs text-caption text-on-surface">
                  <Stars value={job.myStars} />
                  <span>{t('yourRating', { stars: job.myStars })}</span>
                </span>
              ) : job.canRate ? (
                <ButtonLink
                  href={`/trainee/ratings?rate=${job.taskId}`}
                  size="compact"
                  variant="ghost"
                >
                  <Star className="size-4" strokeWidth={1.75} aria-hidden />
                  {t('rate', { employer: job.employerName })}
                </ButtonLink>
              ) : null}
              {job.canDispute ? <OpenDisputeButton taskId={job.taskId} side="trainee" /> : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
