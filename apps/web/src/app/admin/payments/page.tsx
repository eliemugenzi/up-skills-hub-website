import { formatRwf } from '@up-skills-hub/shared';
import { CreditCard, Download } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { DateRangeFilter } from '@/components/admin/payments/date-range-filter';
import {
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  paymentsExportHref,
  paymentsHref,
  paymentsQuery,
  paymentsViewFrom,
} from '@/components/admin/payments/payment-format';
import { PaymentTable } from '@/components/admin/payments/payment-table';
import { UrlSelect } from '@/components/dashboard/url-select';
import { Alert } from '@/components/ui/alert';
import { buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Pagination } from '@/components/ui/pagination';
import { cn } from '@/lib/cn';
import { listAdminPayments } from '@/lib/data/admin-payments';
import { toUrlValue } from '@/lib/url-enum';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('AdminPayments');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * AD6 Payments (FR-ADM-05): every posting-fee transaction with totals for the
 * period, filters, Export CSV and refunds. Payments are simulated (PR 3
 * decision: no payment provider), which the page says plainly.
 */
export default async function PaymentsPage({ searchParams }: { searchParams: SearchParams }) {
  const view = paymentsViewFrom(await searchParams);
  const [t, list] = await Promise.all([
    getTranslations('AdminPayments'),
    listAdminPayments(paymentsQuery(view)),
  ]);
  const pageCount = Math.max(1, Math.ceil(list.total / list.pageSize));
  const from = list.total ? (list.page - 1) * list.pageSize + 1 : 0;
  const to = Math.min(list.total, list.page * list.pageSize);
  const filtered = Boolean(view.status || view.method || view.from || view.to);
  const totals = [
    { key: 'collected', value: formatRwf(list.totals.collectedRwf), tone: 'text-success' },
    { key: 'pending', value: formatRwf(list.totals.pendingRwf), tone: 'text-warning' },
    { key: 'failed', value: String(list.totals.failedCount), tone: 'text-error' },
    { key: 'refunded', value: String(list.totals.refundedCount), tone: 'text-on-surface' },
  ] as const;

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <div className="flex flex-col gap-md lg:flex-row lg:items-start lg:justify-between">
        <div className="flex flex-col gap-sm">
          <h1 className="text-h2-mobile text-on-surface lg:text-h1">{t('title')}</h1>
          <p className="text-body-md text-on-surface-variant">{t('intro')}</p>
        </div>
        <a
          href={paymentsExportHref(view)}
          download
          className={cn(buttonVariants({ variant: 'secondary', size: 'compact' }), 'self-start')}
        >
          <Download className="size-5" strokeWidth={1.75} aria-hidden />
          {t('exportCsv')}
        </a>
      </div>

      <Alert tone="info">{t('simulated')}</Alert>

      <section aria-label={t('totals.label')}>
        <dl className="grid gap-lg sm:grid-cols-2 lg:grid-cols-4">
          {totals.map((total) => (
            <div
              key={total.key}
              className="flex flex-col gap-xs rounded-lg border border-outline bg-surface p-lg"
            >
              <dt className="text-label text-on-surface-variant">{t(`totals.${total.key}`)}</dt>
              <dd className={cn('text-h2-mobile tabular-nums lg:text-h2', total.tone)}>
                {total.value}
              </dd>
              <dd className="text-caption text-on-surface-variant">
                {t(`totals.${total.key}Text`)}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="flex flex-col rounded-lg border border-outline bg-surface">
        <div
          role="group"
          aria-label={t('filters.label')}
          className="flex flex-col gap-md border-b border-outline p-lg lg:flex-row lg:items-end lg:justify-between"
        >
          <div className="flex flex-wrap items-end gap-sm">
            <UrlSelect
              id="payment-status"
              name="status"
              label={t('filters.status')}
              options={[
                { value: '', label: t('filters.allStatuses') },
                ...PAYMENT_STATUSES.map((status) => ({
                  value: toUrlValue(status),
                  label: t(`statuses.${status}`),
                })),
              ]}
              className="w-44"
            />
            <UrlSelect
              id="payment-method"
              name="method"
              label={t('filters.method')}
              options={[
                { value: '', label: t('filters.allMethods') },
                ...PAYMENT_METHODS.map((method) => ({
                  value: toUrlValue(method),
                  label: t(`methods.${method}`),
                })),
              ]}
              className="w-44"
            />
          </div>
          <DateRangeFilter />
        </div>

        {list.payments.length === 0 ? (
          <EmptyState
            className="border-0"
            icon={<CreditCard strokeWidth={1.75} aria-hidden />}
            title={t('empty.title')}
            description={filtered ? t('empty.filtered') : t('empty.text')}
            action={
              filtered ? (
                <Link
                  href={paymentsHref({ status: null, method: null, from: null, to: null, page: 1 })}
                  className={buttonVariants({ variant: 'ghost', size: 'compact' })}
                >
                  {t('empty.clear')}
                </Link>
              ) : undefined
            }
          />
        ) : (
          <PaymentTable payments={list.payments} />
        )}
      </section>

      {list.total > list.pageSize ? (
        <div className="flex flex-col items-center gap-md sm:flex-row sm:justify-between">
          <p className="text-caption text-on-surface-variant tabular-nums">
            {t('showing', { from, to, total: list.total })}
          </p>
          <Pagination
            page={list.page}
            pageCount={pageCount}
            hrefFor={(page) => paymentsHref({ ...view, page })}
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
    </div>
  );
}
