import { formatDate, formatRwf, type MyJob, TaskStatus } from '@up-skills-hub/shared';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Badge } from '@/components/ui/badge';
import { MyJobActions } from './my-job-actions';
import { MY_JOB_STATUS_TONES, WENT_LIVE } from './my-jobs-format';

/**
 * E2 list: a table on wide screens and cards on phones. The applicant count
 * opens E3 for every task that went live.
 */
export async function MyJobsTable({ jobs }: { jobs: MyJob[] }) {
  const t = await getTranslations('MyJobs');
  const dash = <span aria-hidden>—</span>;
  const deadline = (job: MyJob) =>
    job.deadlineOn
      ? formatDate(job.deadlineOn)
      : job.deadlineDays
        ? t('table.afterApproval', { days: job.deadlineDays })
        : dash;
  const applicants = (job: MyJob) =>
    job.status === TaskStatus.PENDING_PAYMENT ? (
      <>
        {dash}
        <span className="sr-only">{t('table.noApplicants')}</span>
      </>
    ) : !WENT_LIVE.includes(job.status) ? (
      t('table.applicantCount', { count: job.applicantCount })
    ) : (
      <Link
        href={`/employer/jobs/${job.id}/applicants`}
        className="inline-flex min-h-11 items-center rounded-sm text-primary hover:underline focus-ring"
        aria-label={t('table.applicantsFor', { count: job.applicantCount, title: job.title })}
      >
        {t('table.applicantCount', { count: job.applicantCount })}
      </Link>
    );
  const status = (job: MyJob) => (
    <div className="flex flex-col items-start gap-xs">
      <span className="flex flex-wrap items-center gap-sm">
        <Badge tone={MY_JOB_STATUS_TONES[job.status]}>{t(`statuses.${job.status}`)}</Badge>
        {job.status === TaskStatus.PENDING_PAYMENT ? (
          <Link
            href={`/jobs/new/${job.id}/pay`}
            className="inline-flex min-h-11 items-center rounded-md px-xs text-label text-primary hover:underline focus-ring"
            aria-label={t('table.payNowFor', { title: job.title })}
          >
            {t('table.payNow')}
          </Link>
        ) : null}
      </span>
      {job.rejectMessage ? (
        <span className="max-w-xs text-caption text-on-surface-variant">{job.rejectMessage}</span>
      ) : null}
    </div>
  );
  const skills = (job: MyJob) =>
    job.skills.length ? (
      <ul className="flex flex-wrap gap-xs" aria-label={t('table.skillsOf', { title: job.title })}>
        {job.skills.map((skill) => (
          <li key={skill.id}>
            <Badge tone="neutral">{skill.name}</Badge>
          </li>
        ))}
      </ul>
    ) : null;

  return (
    <>
      <div className="hidden overflow-x-auto rounded-lg border border-outline bg-surface lg:block">
        <table className="w-full text-left">
          <caption className="sr-only">{t('table.label')}</caption>
          <thead className="border-b border-outline bg-surface-alt">
            <tr className="text-overline text-on-surface-variant uppercase">
              <th scope="col" className="px-md py-md">
                {t('table.task')}
              </th>
              <th scope="col" className="px-md py-md">
                {t('table.budget')}
              </th>
              <th scope="col" className="px-md py-md">
                {t('table.status')}
              </th>
              <th scope="col" className="px-md py-md">
                {t('table.applicants')}
              </th>
              <th scope="col" className="px-md py-md">
                {t('table.deadline')}
              </th>
              <th scope="col" className="px-md py-md">
                {t('table.posted')}
              </th>
              <th scope="col" className="px-md py-md">
                <span className="sr-only">{t('table.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline">
            {jobs.map((job) => (
              <tr key={job.id} className="align-top text-body-sm text-on-surface">
                <th scope="row" className="px-md py-md text-left font-normal">
                  <Link
                    href={`/jobs/${job.id}`}
                    className="mb-xs inline-flex min-h-11 items-center rounded-sm text-label font-semibold text-on-surface hover:text-primary hover:underline focus-ring"
                  >
                    {job.title}
                  </Link>
                  {skills(job)}
                </th>
                <td className="px-md py-md font-semibold whitespace-nowrap tabular-nums">
                  {formatRwf(job.budgetRwf)}
                </td>
                <td className="px-md py-md">{status(job)}</td>
                <td className="px-md py-md whitespace-nowrap">{applicants(job)}</td>
                <td className="px-md py-md whitespace-nowrap tabular-nums">{deadline(job)}</td>
                <td className="px-md py-md whitespace-nowrap tabular-nums">
                  {formatDate(job.createdAt)}
                </td>
                <td className="px-md py-md text-right">
                  <MyJobActions job={job} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="flex flex-col gap-md lg:hidden" aria-label={t('table.label')}>
        {jobs.map((job) => (
          <li
            key={job.id}
            className="flex flex-col gap-sm rounded-lg border border-outline bg-surface p-lg"
          >
            <div className="flex items-start justify-between gap-sm">
              <h2 className="text-label font-semibold text-on-surface">
                <Link
                  href={`/jobs/${job.id}`}
                  className="inline-flex min-h-11 items-center rounded-sm hover:text-primary hover:underline focus-ring"
                >
                  {job.title}
                </Link>
              </h2>
              <MyJobActions job={job} />
            </div>
            {status(job)}
            {skills(job)}
            <dl className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-sm text-body-sm">
              <div>
                <dt className="text-caption text-on-surface-variant">{t('table.budget')}</dt>
                <dd className="font-semibold tabular-nums">{formatRwf(job.budgetRwf)}</dd>
              </div>
              <div>
                <dt className="text-caption text-on-surface-variant">{t('table.applicants')}</dt>
                <dd>{applicants(job)}</dd>
              </div>
              <div>
                <dt className="text-caption text-on-surface-variant">{t('table.deadline')}</dt>
                <dd className="tabular-nums">{deadline(job)}</dd>
              </div>
              <div>
                <dt className="text-caption text-on-surface-variant">{t('table.posted')}</dt>
                <dd className="tabular-nums">{formatDate(job.createdAt)}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}
