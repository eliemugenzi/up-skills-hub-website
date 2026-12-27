import { ADMIN_DISPUTES_TABS, DISPUTE_REASONS } from '@up-skills-hub/shared';
import { ShieldCheck } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { disputesHref, disputesViewFrom } from '@/components/admin/disputes/dispute-format';
import { DisputeTable } from '@/components/admin/disputes/dispute-table';
import { DisputesHeader } from '@/components/admin/disputes/disputes-header';
import { UrlSelect } from '@/components/dashboard/url-select';
import { buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkSegments } from '@/components/ui/link-segments';
import { Pagination } from '@/components/ui/pagination';
import { listAdminDisputes } from '@/lib/data/admin-disputes';
import { toUrlValue } from '@/lib/url-enum';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('AdminDisputes');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * AD14 Disputes (FR-ADM-06, FR-HIR-07): open disputes first, then resolved
 * ones, filtered by status and reason in the URL.
 */
export default async function DisputesPage({ searchParams }: { searchParams: SearchParams }) {
  const view = disputesViewFrom(await searchParams);
  const [t, list] = await Promise.all([
    getTranslations('AdminDisputes'),
    listAdminDisputes({ tab: view.tab, reason: view.reason ?? undefined, page: view.page }),
  ]);
  const pageCount = Math.max(1, Math.ceil(list.total / list.pageSize));
  const from = list.total ? (list.page - 1) * list.pageSize + 1 : 0;
  const to = Math.min(list.total, list.page * list.pageSize);

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <DisputesHeader section="disputes" openCount={list.counts.OPEN} />

      <div className="flex flex-col gap-md lg:flex-row lg:items-center lg:justify-between">
        <LinkSegments
          label={t('tabsLabel')}
          className="self-start"
          items={ADMIN_DISPUTES_TABS.map((tab) => ({
            label: t(`tabs.${tab}`, { count: list.counts[tab] }),
            href: disputesHref({ ...view, tab, page: 1 }),
            active: view.tab === tab,
          }))}
        />
        <UrlSelect
          id="dispute-reason"
          name="reason"
          label={t('reasonLabel')}
          options={[
            { value: '', label: t('allReasons') },
            ...DISPUTE_REASONS.map((reason) => ({
              value: toUrlValue(reason),
              label: t(`reasons.${reason}`),
            })),
          ]}
          className="w-full lg:w-56"
        />
      </div>

      {list.disputes.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck strokeWidth={1.75} aria-hidden />}
          title={t(`empty.${view.tab}.title`)}
          description={view.reason ? t('empty.reason') : t(`empty.${view.tab}.text`)}
          action={
            view.reason ? (
              <Link
                href={disputesHref({ ...view, reason: null, page: 1 })}
                className={buttonVariants({ variant: 'ghost', size: 'compact' })}
              >
                {t('empty.clear')}
              </Link>
            ) : undefined
          }
        />
      ) : (
        <>
          <DisputeTable disputes={list.disputes} />
          {list.total > list.pageSize ? (
            <div className="flex flex-col items-center gap-md sm:flex-row sm:justify-between">
              <p className="text-caption text-on-surface-variant tabular-nums">
                {t('showing', { from, to, total: list.total })}
              </p>
              <Pagination
                page={list.page}
                pageCount={pageCount}
                hrefFor={(page) => disputesHref({ ...view, page })}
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
