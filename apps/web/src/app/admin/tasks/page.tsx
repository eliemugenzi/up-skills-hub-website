import { CheckSquare } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { TASK_REVIEW_TABS, tasksHref, tasksViewFrom } from '@/components/admin/tasks/task-format';
import { TaskTable } from '@/components/admin/tasks/task-table';
import { UrlSearch } from '@/components/dashboard/url-search';
import { buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkTabs } from '@/components/ui/link-tabs';
import { Pagination } from '@/components/ui/pagination';
import { listAdminTasks } from '@/lib/data/admin-tasks';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('AdminTasks');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * AD4 Task approvals (FR-ADM-04): paid tasks wait in Pending, oldest first,
 * until an admin approves or rejects them. The tab, search and page live in
 * the URL.
 */
export default async function TasksPage({ searchParams }: { searchParams: SearchParams }) {
  const view = tasksViewFrom(await searchParams);
  const [t, list] = await Promise.all([
    getTranslations('AdminTasks'),
    listAdminTasks({ tab: view.tab, q: view.q || undefined, page: view.page }),
  ]);
  const pageCount = Math.max(1, Math.ceil(list.total / list.pageSize));
  const from = list.total ? (list.page - 1) * list.pageSize + 1 : 0;
  const to = Math.min(list.total, list.page * list.pageSize);

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <div className="flex flex-col gap-sm">
        <h1 className="text-h2-mobile text-on-surface lg:text-h1">{t('title')}</h1>
        <p className="text-body-md text-on-surface-variant">{t('intro')}</p>
      </div>

      <div className="flex flex-col gap-md lg:flex-row lg:items-end lg:justify-between">
        <LinkTabs
          label={t('tabsLabel')}
          className="lg:border-b-0"
          items={TASK_REVIEW_TABS.map((tab) => ({
            label: t(`tabs.${tab}`),
            count: list.counts[tab],
            href: tasksHref({ tab, q: view.q, page: 1 }),
            active: view.tab === tab,
          }))}
        />
        <UrlSearch
          id="task-search"
          label={t('searchLabel')}
          placeholder={t('searchPlaceholder')}
          resetParams={['page']}
          className="w-full lg:w-search"
        />
      </div>

      {list.tasks.length === 0 ? (
        <EmptyState
          icon={<CheckSquare strokeWidth={1.75} aria-hidden />}
          title={t(`empty.${view.tab}.title`)}
          description={view.q ? t('empty.search', { q: view.q }) : t(`empty.${view.tab}.text`)}
          action={
            view.q ? (
              <Link
                href={tasksHref({ ...view, q: '', page: 1 })}
                className={buttonVariants({ variant: 'ghost', size: 'compact' })}
              >
                {t('empty.clear')}
              </Link>
            ) : undefined
          }
        />
      ) : (
        <>
          <TaskTable tasks={list.tasks} />
          {list.total > list.pageSize ? (
            <div className="flex flex-col items-center gap-md sm:flex-row sm:justify-between">
              <p className="text-caption text-on-surface-variant tabular-nums">
                {t('showing', { from, to, total: list.total })}
              </p>
              <Pagination
                page={list.page}
                pageCount={pageCount}
                hrefFor={(page) => tasksHref({ ...view, page })}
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
    </div>
  );
}
