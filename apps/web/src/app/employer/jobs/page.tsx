import { MY_JOBS_TABS, MyJobsTab } from '@up-skills-hub/shared';
import { Briefcase, Plus } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { myJobsHref, myJobsViewFrom } from '@/components/employer/jobs/my-jobs-format';
import { MyJobsTable } from '@/components/employer/jobs/my-jobs-table';
import { UrlSearch } from '@/components/dashboard/url-search';
import { buttonVariants, ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkTabs } from '@/components/ui/link-tabs';
import { Pagination } from '@/components/ui/pagination';
import { listMyJobs } from '@/lib/data/employer-jobs';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('MyJobs');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * E2 My Jobs (FR-EMP-02, FR-EMP-03): every task the employer posted, by
 * status, with its applicants and what can still be done (pay, edit, view,
 * cancel). The design's Rejected tab is "Closed": rejected, cancelled and
 * expired tasks together. The tab, search and page live in the URL.
 */
export default async function MyJobsPage({ searchParams }: { searchParams: SearchParams }) {
  const view = myJobsViewFrom(await searchParams);
  const [t, list] = await Promise.all([
    getTranslations('MyJobs'),
    listMyJobs({ tab: view.tab, q: view.q || undefined, page: view.page }),
  ]);
  const pageCount = Math.max(1, Math.ceil(list.total / list.pageSize));
  const from = list.total ? (list.page - 1) * list.pageSize + 1 : 0;
  const to = Math.min(list.total, list.page * list.pageSize);
  const nothingYet = list.counts.ALL === 0 && !view.q;

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <div className="flex flex-col gap-md sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-sm">
          <h1 className="text-h2-mobile text-on-surface lg:text-h1">{t('title')}</h1>
          <p className="text-body-md text-on-surface-variant">{t('intro')}</p>
        </div>
        <ButtonLink href="/jobs/new" className="self-start">
          <Plus className="size-4" strokeWidth={1.75} aria-hidden />
          {t('postJob')}
        </ButtonLink>
      </div>

      {nothingYet ? (
        <EmptyState
          icon={<Briefcase strokeWidth={1.75} aria-hidden />}
          title={t('empty.none.title')}
          description={t('empty.none.text')}
        />
      ) : (
        <>
          {/* Seven tabs need the full width, so the search sits on its own row. */}
          <UrlSearch
            id="my-jobs-search"
            label={t('searchLabel')}
            placeholder={t('searchPlaceholder')}
            resetParams={['page']}
            className="w-full lg:w-search"
          />
          <LinkTabs
            label={t('tabsLabel')}
            items={MY_JOBS_TABS.map((tab) => ({
              label: t(`tabs.${tab}`),
              count: list.counts[tab],
              href: myJobsHref({ tab, q: view.q, page: 1 }),
              active: view.tab === tab,
            }))}
          />

          {list.jobs.length === 0 ? (
            <EmptyState
              icon={<Briefcase strokeWidth={1.75} aria-hidden />}
              title={t(view.q ? 'empty.search.title' : 'empty.tab.title')}
              description={
                view.q
                  ? t('empty.search.text', { q: view.q })
                  : t('empty.tab.text', { tab: t(`tabs.${view.tab}`) })
              }
              action={
                view.q || view.tab !== MyJobsTab.ALL ? (
                  <Link
                    href={myJobsHref({ tab: MyJobsTab.ALL, q: '', page: 1 })}
                    className={buttonVariants({ variant: 'ghost', size: 'compact' })}
                  >
                    {t('empty.showAll')}
                  </Link>
                ) : undefined
              }
            />
          ) : (
            <>
              <MyJobsTable jobs={list.jobs} />
              {list.total > list.pageSize ? (
                <div className="flex flex-col items-center gap-md sm:flex-row sm:justify-between">
                  <p className="text-caption text-on-surface-variant tabular-nums">
                    {t('showing', { from, to, total: list.total })}
                  </p>
                  <Pagination
                    page={list.page}
                    pageCount={pageCount}
                    hrefFor={(page) => myJobsHref({ ...view, page })}
                    labels={{
                      nav: t('pagination.nav'),
                      previous: t('pagination.previous'),
                      next: t('pagination.next'),
                      page: (page) => t('pagination.page', { page }),
                      pageOf: (page, count) => t('pagination.pageOf', { page, count }),
                    }}
                  />
                </div>
              ) : null}
            </>
          )}
        </>
      )}
    </div>
  );
}
