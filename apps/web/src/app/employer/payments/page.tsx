import {
  EMPLOYER_PAYMENTS_TABS,
  EmployerPaymentsTab,
  type EmployerPaymentsQuery,
  formatRwf,
} from '@up-skills-hub/shared';
import { CreditCard, Download, Plus } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { DateRangeFilter } from '@/components/dashboard/date-range-filter';
import { FeeTable } from '@/components/employer/payments/fee-table';
import { TraineePaymentTable } from '@/components/employer/payments/trainee-payment-table';
import { Alert } from '@/components/ui/alert';
import { ButtonLink, buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkTabs } from '@/components/ui/link-tabs';
import { getEmployerPayments } from '@/lib/data/completion';
import { cn } from '@/lib/cn';
import { fromUrlValue, toUrlValue } from '@/lib/url-enum';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('EmployerPayments');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function viewFrom(params: Record<string, string | string[] | undefined>) {
  const from = one(params.from);
  const to = one(params.to);
  return {
    tab: fromUrlValue(EMPLOYER_PAYMENTS_TABS, one(params.tab)) ?? EmployerPaymentsTab.FEES,
    from: from && DATE.test(from) ? from : undefined,
    to: to && DATE.test(to) && (!from || !DATE.test(from) || from <= to) ? to : undefined,
  };
}

function hrefFor(path: string, view: EmployerPaymentsQuery, tab = view.tab) {
  const params = new URLSearchParams();
  if (tab && tab !== EmployerPaymentsTab.FEES) params.set('tab', toUrlValue(tab));
  if (view.from) params.set('from', view.from);
  if (view.to) params.set('to', view.to);
  const query = params.toString();
  return `${path}${query ? `?${query}` : ''}`;
}

/**
 * E6 Payments (FR-EMP-04): posting fees paid to Up Skills Hub (with
 * receipts) and the budgets paid directly to trainees, for a period, with
 * Export CSV of the open tab.
 */
export default async function EmployerPaymentsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const view = viewFrom(await searchParams);
  const [t, data] = await Promise.all([
    getTranslations('EmployerPayments'),
    getEmployerPayments(view),
  ]);
  const exportHref = `/api/employer/payment-history/export?${new URLSearchParams(
    Object.entries({ tab: view.tab, from: view.from, to: view.to }).filter(
      (entry): entry is [string, string] => Boolean(entry[1]),
    ),
  ).toString()}`;
  const fees = view.tab === EmployerPaymentsTab.FEES;
  const stats = fees
    ? [
        { label: t('stats.feesPaid'), value: formatRwf(data.totals.feesPaidRwf) },
        { label: t('stats.tasksPosted'), value: String(data.totals.tasksPosted) },
        { label: t('stats.refunded'), value: String(data.totals.refunded) },
      ]
    : [
        { label: t('stats.paidToTrainees'), value: formatRwf(data.totals.paidToTraineesRwf) },
        { label: t('stats.awaiting'), value: String(data.totals.awaitingConfirmation) },
      ];
  const empty = fees ? data.fees.length === 0 : data.trainees.length === 0;

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <div className="flex flex-col gap-md lg:flex-row lg:items-start lg:justify-between">
        <div className="flex flex-col gap-sm">
          <h1 className="text-h2-mobile text-on-surface lg:text-h1">{t('title')}</h1>
          <p className="text-body-md text-on-surface-variant">{t('subtitle')}</p>
        </div>
        <a
          href={exportHref}
          download
          className={cn(buttonVariants({ variant: 'secondary', size: 'compact' }), 'self-start')}
        >
          <Download className="size-5" strokeWidth={1.75} aria-hidden />
          {t('export')}
        </a>
      </div>

      <section aria-label={t('period.label')}>
        <DateRangeFilter namespace="EmployerPayments.period" />
      </section>

      <LinkTabs
        label={t('tabs.label')}
        items={EMPLOYER_PAYMENTS_TABS.map((tab) => ({
          label: t(`tabs.${tab}`),
          href: hrefFor('/employer/payments', view, tab),
          active: tab === view.tab,
        }))}
      />

      <dl
        className={cn(
          'grid grid-cols-[minmax(0,1fr)] gap-lg',
          fees ? 'sm:grid-cols-3' : 'sm:grid-cols-2',
        )}
      >
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-lg border border-outline bg-surface p-lg">
            <dt className="text-caption text-on-surface-variant">{stat.label}</dt>
            <dd className="mt-xs text-h3 text-on-surface tabular-nums">{stat.value}</dd>
          </div>
        ))}
      </dl>

      {!fees ? <Alert>{t('trainees.note')}</Alert> : null}

      {empty ? (
        <EmptyState
          icon={<CreditCard className="size-6" strokeWidth={1.75} aria-hidden />}
          title={t(`empty.${view.tab}`)}
          description={t(`empty.${view.tab}Text`)}
          action={
            fees ? (
              <ButtonLink href="/jobs/new" variant="secondary">
                <Plus className="size-4" strokeWidth={1.75} aria-hidden />
                {t('empty.action')}
              </ButtonLink>
            ) : null
          }
        />
      ) : fees ? (
        <FeeTable rows={data.fees} />
      ) : (
        <TraineePaymentTable rows={data.trainees} />
      )}
    </div>
  );
}
