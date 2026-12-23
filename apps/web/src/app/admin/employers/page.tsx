import { EmployerAccountStatus } from '@up-skills-hub/shared';
import { Building2 } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { EmployerRequestCard } from '@/components/admin/employers/employer-request-card';
import {
  EMPLOYER_STATUSES,
  employersHref,
  employersViewFrom,
} from '@/components/admin/employers/employer-format';
import { EmployerTable } from '@/components/admin/employers/employer-table';
import { UrlSearch } from '@/components/dashboard/url-search';
import { buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkTabs } from '@/components/ui/link-tabs';
import { Pagination } from '@/components/ui/pagination';
import { listEmployers } from '@/lib/data/admin-employers';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('AdminEmployers');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * AD3 Employer approvals (FR-ADM-02): requests from "Register as an
 * Employer" wait in Pending with everything needed to decide; approved,
 * rejected and deactivated employers are listed in their own tabs. The tab,
 * search and page live in the URL.
 */
export default async function EmployersPage({ searchParams }: { searchParams: SearchParams }) {
  const view = employersViewFrom(await searchParams);
  const [t, list] = await Promise.all([
    getTranslations('AdminEmployers'),
    listEmployers({ status: view.status, q: view.q || undefined, page: view.page }),
  ]);
  const pageCount = Math.max(1, Math.ceil(list.total / list.pageSize));
  const from = list.total ? (list.page - 1) * list.pageSize + 1 : 0;
  const to = Math.min(list.total, list.page * list.pageSize);

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <div className="flex flex-col gap-md lg:flex-row lg:items-center lg:justify-between">
        <h1 className="text-h2-mobile text-on-surface lg:text-h1">{t('title')}</h1>
        <UrlSearch
          id="employer-search"
          label={t('searchLabel')}
          placeholder={t('searchPlaceholder')}
          resetParams={['page']}
          className="w-full lg:w-search"
        />
      </div>

      <LinkTabs
        label={t('tabsLabel')}
        items={EMPLOYER_STATUSES.map((status) => ({
          label: t(`tabs.${status}`),
          count: list.counts[status],
          href: employersHref({ status, q: view.q, page: 1 }),
          active: view.status === status,
        }))}
      />

      {list.employers.length === 0 ? (
        <EmptyState
          icon={<Building2 strokeWidth={1.75} aria-hidden />}
          title={t(`empty.${view.status}.title`)}
          description={view.q ? t('empty.search', { q: view.q }) : t(`empty.${view.status}.text`)}
          action={
            view.q ? (
              <Link
                href={employersHref({ ...view, q: '', page: 1 })}
                className={buttonVariants({ variant: 'ghost', size: 'compact' })}
              >
                {t('empty.clear')}
              </Link>
            ) : undefined
          }
        />
      ) : (
        <>
          {view.status === EmployerAccountStatus.PENDING ? (
            <div className="flex flex-col gap-lg">
              {list.employers.map((employer) => (
                <EmployerRequestCard key={employer.id} employer={employer} />
              ))}
            </div>
          ) : (
            <EmployerTable employers={list.employers} status={view.status} />
          )}
          {list.total > list.pageSize ? (
            <div className="flex flex-col items-center gap-md sm:flex-row sm:justify-between">
              <p className="text-caption text-on-surface-variant tabular-nums">
                {t('showing', { from, to, total: list.total })}
              </p>
              <Pagination
                page={list.page}
                pageCount={pageCount}
                hrefFor={(page) => employersHref({ ...view, page })}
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
