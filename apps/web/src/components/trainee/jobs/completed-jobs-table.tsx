import { formatDate, formatRwf, type TraineeCompletedJob } from '@up-skills-hub/shared';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';

/**
 * T3 Completed (FR-TRN-05). Confirming the payment and rating the employer
 * come with Phase 4, PR 3.
 */
export async function CompletedJobsTable({ jobs }: { jobs: TraineeCompletedJob[] }) {
  const t = await getTranslations('TraineeJobs.completed');
  return (
    <ul className="flex flex-col divide-y divide-outline rounded-lg border border-outline bg-surface">
      {jobs.map((job) => (
        <li
          key={job.taskId}
          className="grid grid-cols-[minmax(0,1fr)] gap-xs p-md sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)] sm:items-center"
        >
          <div>
            <Link
              href={`/jobs/${job.taskId}`}
              className="inline-flex min-h-11 items-center rounded-sm text-label font-semibold text-on-surface hover:text-primary hover:underline focus-ring"
            >
              {job.title}
            </Link>
            <p className="text-caption text-on-surface-variant">{job.employerName}</p>
          </div>
          <p className="text-body-sm font-semibold text-on-surface tabular-nums">
            <span className="sr-only">{t('amount')}: </span>
            {formatRwf(job.agreedBudgetRwf)}
          </p>
          <p className="text-body-sm text-on-surface-variant tabular-nums">
            {t('completedOn', { date: formatDate(job.completedAt) })}
          </p>
        </li>
      ))}
    </ul>
  );
}
