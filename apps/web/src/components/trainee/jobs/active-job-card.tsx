import { formatDate, formatRwf, TaskStatus, type TraineeActiveJob } from '@up-skills-hub/shared';
import { CalendarDays, CheckCircle2, Clock, Wallet } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { OpenDisputeButton } from '@/components/disputes/open-dispute-button';
import { MarkDoneButton } from './mark-done-button';

/**
 * T3 Active (FR-TRN-05): the agreed budget and due date, and "Mark work as
 * done". Messages open with Phase 4, PR 2, so there is no messages button yet.
 */
export async function ActiveJobCard({ job }: { job: TraineeActiveJob }) {
  const t = await getTranslations('TraineeJobs.active');
  const tStatus = await getTranslations('MyJobs.statuses');
  const overdue = job.daysLeft < 0;
  return (
    <article className="flex flex-col gap-lg rounded-xl border border-outline bg-surface p-lg lg:max-w-form-wide">
      <div className="flex flex-col gap-md sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-md">
          <Avatar name={job.employer.name} src={job.employer.logoUrl} unoptimized />
          <div className="flex flex-col gap-xs">
            <h2 className="flex flex-wrap items-center gap-sm text-h3 text-on-surface">
              <Link
                href={`/jobs/${job.taskId}`}
                className="rounded-sm hover:text-primary hover:underline focus-ring"
              >
                {job.title}
              </Link>
              <Badge tone={job.status === TaskStatus.DISPUTED ? 'error' : 'info'}>
                {tStatus(job.status)}
              </Badge>
            </h2>
            <p className="text-body-sm text-on-surface-variant">{job.employer.name}</p>
          </div>
        </div>
        {job.doneMarkedAt ? null : (
          <Badge tone={overdue ? 'error' : 'warning'} className="gap-xs self-start">
            <Clock className="size-4" strokeWidth={1.75} aria-hidden />
            {overdue
              ? t('overdue', { count: -job.daysLeft })
              : job.daysLeft === 0
                ? t('dueToday')
                : t('daysLeft', { count: job.daysLeft })}
          </Badge>
        )}
      </div>

      <dl className="grid grid-cols-[minmax(0,1fr)] gap-md sm:grid-cols-2">
        <div className="flex items-center gap-md rounded-md border border-outline bg-surface-alt p-md">
          <Wallet className="size-5 text-primary" strokeWidth={1.75} aria-hidden />
          <div>
            <dt className="text-caption text-on-surface-variant">{t('budget')}</dt>
            <dd className="text-label font-semibold text-on-surface tabular-nums">
              {formatRwf(job.agreedBudgetRwf)}
            </dd>
          </div>
        </div>
        <div className="flex items-center gap-md rounded-md border border-outline bg-surface-alt p-md">
          <CalendarDays className="size-5 text-primary" strokeWidth={1.75} aria-hidden />
          <div>
            <dt className="text-caption text-on-surface-variant">{t('due')}</dt>
            <dd className="text-label font-semibold text-on-surface tabular-nums">
              {formatDate(job.dueOn)}
            </dd>
          </div>
        </div>
      </dl>

      <div className="flex flex-col gap-md border-t border-outline pt-md sm:flex-row sm:items-center sm:justify-between">
        <p className="text-caption text-on-surface-variant">
          {t('paidDirectly', { employer: job.employer.name })}
        </p>
        {job.doneMarkedAt ? (
          <p className="inline-flex items-center gap-sm text-label text-success">
            <CheckCircle2 className="size-5" strokeWidth={1.75} aria-hidden />
            {t('markedDone', { date: formatDate(job.doneMarkedAt), employer: job.employer.name })}
          </p>
        ) : job.status === TaskStatus.IN_PROGRESS ? (
          <MarkDoneButton taskId={job.taskId} title={job.title} employerName={job.employer.name} />
        ) : null}
      </div>
      {job.canDispute ? (
        <div className="flex justify-end">
          <OpenDisputeButton taskId={job.taskId} side="trainee" />
        </div>
      ) : null}
    </article>
  );
}
