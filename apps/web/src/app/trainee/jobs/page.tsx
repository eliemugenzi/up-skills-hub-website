import { TRAINEE_JOBS_TABS, TraineeJobsTab } from '@up-skills-hub/shared';
import { ArrowRight, Briefcase, Search } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ActiveJobCard } from '@/components/trainee/jobs/active-job-card';
import { AppliedJobsTable } from '@/components/trainee/jobs/applied-jobs-table';
import { CompletedJobsTable } from '@/components/trainee/jobs/completed-jobs-table';
import {
  traineeJobsHref,
  traineeJobsViewFrom,
} from '@/components/trainee/jobs/trainee-jobs-format';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkTabs } from '@/components/ui/link-tabs';
import { Pagination } from '@/components/ui/pagination';
import { listTraineeJobs } from '@/lib/data/hiring';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('TraineeJobs');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * T3 My jobs (FR-TRN-04, FR-TRN-05), for trainees and interns: applications
 * with their status and Withdraw, active tasks with "Mark work as done", and
 * completed tasks. The tab and page live in the URL.
 */
export default async function TraineeJobsPage({ searchParams }: { searchParams: SearchParams }) {
  const view = traineeJobsViewFrom(await searchParams);
  const [t, data] = await Promise.all([
    getTranslations('TraineeJobs'),
    listTraineeJobs({ tab: view.tab, page: view.page }),
  ]);
  const total = data.counts[view.tab];
  const pageCount = Math.max(1, Math.ceil(total / data.pageSize));
  const nothingYet = data.counts.APPLIED === 0;
  const rows =
    view.tab === TraineeJobsTab.APPLIED
      ? data.applied.length
      : view.tab === TraineeJobsTab.ACTIVE
        ? data.active.length
        : data.completed.length;

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <div className="flex flex-col gap-md sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-sm">
          <h1 className="text-h2-mobile text-on-surface lg:text-h1">{t('title')}</h1>
          <p className="text-body-md text-on-surface-variant">{t('intro')}</p>
        </div>
        {/* With nothing applied yet, the empty state's button is the page's one primary. */}
        {nothingYet ? null : (
          <ButtonLink href="/jobs" className="self-start">
            <Search className="size-4" strokeWidth={1.75} aria-hidden />
            {t('browse')}
          </ButtonLink>
        )}
      </div>

      <LinkTabs
        label={t('tabsLabel')}
        items={TRAINEE_JOBS_TABS.map((tab) => ({
          label: t(`tabs.${tab}`),
          count: data.counts[tab],
          href: traineeJobsHref({ tab, page: 1 }),
          active: view.tab === tab,
        }))}
      />

      {rows === 0 ? (
        <EmptyState
          icon={<Briefcase strokeWidth={1.75} aria-hidden />}
          title={t(`empty.${view.tab}.title`)}
          description={t(`empty.${view.tab}.text`)}
          action={
            nothingYet ? (
              <ButtonLink href="/jobs">
                {t('browse')}
                <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
              </ButtonLink>
            ) : undefined
          }
        />
      ) : view.tab === TraineeJobsTab.APPLIED ? (
        <AppliedJobsTable jobs={data.applied} />
      ) : view.tab === TraineeJobsTab.ACTIVE ? (
        <ul className="flex flex-col gap-lg">
          {data.active.map((job) => (
            <li key={job.taskId}>
              <ActiveJobCard job={job} />
            </li>
          ))}
        </ul>
      ) : (
        <CompletedJobsTable jobs={data.completed} />
      )}

      {total > data.pageSize ? (
        <Pagination
          page={data.page}
          pageCount={pageCount}
          hrefFor={(page) => traineeJobsHref({ ...view, page })}
          labels={{
            nav: t('pagination.nav'),
            previous: t('pagination.previous'),
            next: t('pagination.next'),
            page: (page) => t('pagination.page', { page }),
            pageOf: (page, count) => t('pagination.pageOf', { page, count }),
          }}
        />
      ) : null}
    </div>
  );
}
