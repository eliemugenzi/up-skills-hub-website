import { formatRwf, type MarketplaceFees, postingFee } from '@up-skills-hub/shared';
import { Info } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type ReactNode } from 'react';
import { Card } from '@/components/ui/card';

/** The fee for a budget typed so far, or null while it isn't a whole number yet. */
export function feeFor(budget: unknown, fees: MarketplaceFees): number | null {
  const value = typeof budget === 'number' ? budget : Number(budget);
  return Number.isInteger(value) && value > 0 ? postingFee(value, fees) : null;
}

/**
 * M5 "Cost summary" (FR-PST-02): the budget, the posting fee from the
 * current admin settings (`ceil(budget × percent / 100)`, at least the
 * minimum fee) and what is paid now. The API works the fee out again.
 */
export function CostSummary({
  budget,
  fees,
  actions,
}: {
  budget: unknown;
  fees: MarketplaceFees;
  actions: ReactNode;
}) {
  const t = useTranslations('PostJob.summary');
  const fee = feeFor(budget, fees);
  const amount = fee === null ? null : Number(budget);
  return (
    <Card
      as="article"
      className="flex flex-col gap-lg lg:sticky lg:top-xl"
      aria-labelledby="cost-title"
    >
      <h2 id="cost-title" className="text-h3 text-on-surface">
        {t('title')}
      </h2>
      <dl className="flex flex-col gap-md text-body-sm">
        <div>
          <div className="flex items-baseline justify-between gap-md">
            <dt className="text-on-surface-variant">{t('budget')}</dt>
            <dd className="text-label text-on-surface tabular-nums">
              {amount === null ? '—' : formatRwf(amount)}
            </dd>
          </div>
          <p className="text-caption text-on-surface-variant">{t('budgetNote')}</p>
        </div>
        <div className="flex items-baseline justify-between gap-md">
          <dt className="text-on-surface-variant">{t('fee', { percent: fees.feePercent })}</dt>
          <dd className="text-label text-on-surface tabular-nums">
            {fee === null ? '—' : formatRwf(fee)}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-md border-t border-outline pt-md">
          <dt className="text-h4 text-on-surface">{t('payNow')}</dt>
          <dd className="text-h4 text-on-surface tabular-nums" aria-live="polite">
            {fee === null ? '—' : formatRwf(fee)}
          </dd>
        </div>
      </dl>
      {fee === null ? (
        <p className="text-caption text-on-surface-variant">{t('noBudget')}</p>
      ) : null}
      <p className="flex items-start gap-sm rounded-md border border-outline bg-surface-alt p-md text-caption text-on-surface-variant">
        <Info className="mt-px size-4 shrink-0 text-info" strokeWidth={1.75} aria-hidden />
        {t('note', { minFee: formatRwf(fees.minimumFeeRwf) })}
      </p>
      {actions}
    </Card>
  );
}
