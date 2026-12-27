import { JOBS_PAGE_SIZE } from '@up-skills-hub/shared';
import { Briefcase } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { JobCard } from '@/components/jobs/job-card';
import { ClearJobFilters, JobFilterPanel, JobSortSelect } from '@/components/jobs/job-filter-panel';
import {
  hasJobFilters,
  type JobSearchParams,
  parseJobFilters,
  toJobQuery,
} from '@/components/jobs/job-filters';
import { MarketplaceHeader } from '@/components/talent/marketplace-header';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Pagination } from '@/components/ui/pagination';
import { Container } from '@/components/ui/section';
import { listJobs } from '@/lib/data/jobs';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Jobs.meta');
  return { title: t('title'), description: t('description') };
}

/** M3 Browse Jobs (FR-JOB-01, FR-JOB-02): open tasks, filtered from the URL. */
export default async function BrowseJobsPage({
  searchParams,
}: {
  searchParams: Promise<JobSearchParams>;
}) {
  const params = await searchParams;
  const filters = parseJobFilters(params);
  const [result, t] = await Promise.all([
    listJobs(toJobQuery(filters)),
    getTranslations('Jobs.results'),
  ]);
  const pageCount = Math.max(1, Math.ceil(result.total / result.pageSize));
  const hrefFor = (page: number) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (key === 'page' || value === undefined) continue;
      for (const item of Array.isArray(value) ? value : [value]) query.append(key, item);
    }
    if (page > 1) query.set('page', String(page));
    const text = query.toString();
    return text ? `/jobs?${text}` : '/jobs';
  };
  const from = (result.page - 1) * result.pageSize + 1;

  return (
    <>
      <MarketplaceHeader active="jobs" />
      <Container className="grid grid-cols-[minmax(0,1fr)] gap-xl py-2xl lg:grid-cols-[17.5rem_minmax(0,1fr)] lg:items-start lg:py-3xl">
        <JobFilterPanel skills={result.skillCounts} />
        <section aria-labelledby="jobs-count" className="flex min-w-0 flex-col gap-lg">
          <div className="flex flex-col justify-between gap-md sm:flex-row sm:items-center">
            <h2 id="jobs-count" className="text-label text-on-surface" aria-live="polite">
              {t('count', { count: result.total })}
            </h2>
            {result.total > 1 ? <JobSortSelect /> : null}
          </div>
          {result.jobs.length ? (
            <>
              <ul className="flex flex-col gap-lg">
                {result.jobs.map((job) => (
                  <li key={job.id}>
                    <JobCard job={job} />
                  </li>
                ))}
              </ul>
              <div className="flex flex-col items-center justify-between gap-md sm:flex-row">
                <p className="text-body-sm text-on-surface-variant">
                  {t('showing', {
                    from,
                    to: from + result.jobs.length - 1,
                    total: result.total,
                    pageSize: JOBS_PAGE_SIZE,
                  })}
                </p>
                {pageCount > 1 ? (
                  <Pagination
                    page={result.page}
                    pageCount={pageCount}
                    hrefFor={hrefFor}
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
            </>
          ) : hasJobFilters(filters) ? (
            <EmptyState
              icon={<Briefcase strokeWidth={1.75} aria-hidden />}
              title={t('emptyTitle')}
              description={t('emptyBody')}
              action={<ClearJobFilters />}
            />
          ) : (
            <EmptyState
              icon={<Briefcase strokeWidth={1.75} aria-hidden />}
              title={t('noneYetTitle')}
              description={t('noneYetBody')}
              action={
                <ButtonLink href="/talent" variant="secondary">
                  {t('noneYetAction')}
                </ButtonLink>
              }
            />
          )}
        </section>
      </Container>
    </>
  );
}
