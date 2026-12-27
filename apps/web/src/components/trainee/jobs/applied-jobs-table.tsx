import { formatDate, formatRwf, type TraineeAppliedJob } from '@up-skills-hub/shared';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Badge } from '@/components/ui/badge';
import { TRAINEE_APPLICATION_TONES } from './trainee-jobs-format';
import { WithdrawButton } from './withdraw-button';

/** T3 Applied (FR-TRN-04): a table on wide screens and cards on phones. */
export async function AppliedJobsTable({ jobs }: { jobs: TraineeAppliedJob[] }) {
  const t = await getTranslations('TraineeJobs');
  const dash = <span aria-hidden>—</span>;
  const title = (job: TraineeAppliedJob) => (
    <Link
      href={`/jobs/${job.taskId}`}
      className="inline-flex min-h-11 items-center rounded-sm text-label font-semibold text-on-surface hover:text-primary hover:underline focus-ring"
    >
      {job.title}
    </Link>
  );
  const status = (job: TraineeAppliedJob) => (
    <Badge tone={TRAINEE_APPLICATION_TONES[job.status]}>{t(`statuses.${job.status}`)}</Badge>
  );
  const action = (job: TraineeAppliedJob) =>
    job.canWithdraw ? <WithdrawButton taskId={job.taskId} title={job.title} /> : dash;

  return (
    <>
      <div className="hidden overflow-x-auto rounded-lg border border-outline bg-surface lg:block">
        <table className="w-full text-left">
          <caption className="sr-only">{t('applied.label')}</caption>
          <thead className="border-b border-outline bg-surface-alt">
            <tr className="text-overline text-on-surface-variant uppercase">
              <th scope="col" className="px-md py-md">
                {t('applied.task')}
              </th>
              <th scope="col" className="px-md py-md">
                {t('applied.employer')}
              </th>
              <th scope="col" className="px-md py-md">
                {t('applied.budget')}
              </th>
              <th scope="col" className="px-md py-md">
                {t('applied.appliedOn')}
              </th>
              <th scope="col" className="px-md py-md">
                {t('applied.status')}
              </th>
              <th scope="col" className="px-md py-md text-right">
                {t('applied.action')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline">
            {jobs.map((job) => (
              <tr key={job.taskId} className="text-body-sm text-on-surface">
                <th scope="row" className="px-md py-sm text-left font-normal">
                  {title(job)}
                </th>
                <td className="px-md py-sm">{job.employerName}</td>
                <td className="px-md py-sm font-semibold whitespace-nowrap tabular-nums">
                  {formatRwf(job.budgetRwf)}
                </td>
                <td className="px-md py-sm whitespace-nowrap tabular-nums">
                  {formatDate(job.appliedAt)}
                </td>
                <td className="px-md py-sm">{status(job)}</td>
                <td className="px-md py-sm text-right">{action(job)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="flex flex-col gap-md lg:hidden" aria-label={t('applied.label')}>
        {jobs.map((job) => (
          <li
            key={job.taskId}
            className="flex flex-col gap-sm rounded-lg border border-outline bg-surface p-lg"
          >
            <h2>{title(job)}</h2>
            <p className="text-body-sm text-on-surface-variant">{job.employerName}</p>
            <div className="flex flex-wrap items-center justify-between gap-sm">
              {status(job)}
              {job.canWithdraw ? <WithdrawButton taskId={job.taskId} title={job.title} /> : null}
            </div>
            <dl className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-sm text-body-sm">
              <div>
                <dt className="text-caption text-on-surface-variant">{t('applied.budget')}</dt>
                <dd className="font-semibold tabular-nums">{formatRwf(job.budgetRwf)}</dd>
              </div>
              <div>
                <dt className="text-caption text-on-surface-variant">{t('applied.appliedOn')}</dt>
                <dd className="tabular-nums">{formatDate(job.appliedAt)}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}
