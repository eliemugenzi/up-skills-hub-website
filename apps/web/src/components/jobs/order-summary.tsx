import { formatRwf } from '@up-skills-hub/shared';
import { Lock } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Alert } from '@/components/ui/alert';
import { Card } from '@/components/ui/card';

/** M6 "Order summary": the task, its budget, the fee rate and what is due now. */
export async function OrderSummary({
  title,
  budgetRwf,
  feePercent,
  feeRwf,
}: {
  title: string;
  budgetRwf: number;
  feePercent: number;
  feeRwf: number;
}) {
  const t = await getTranslations('PostJob.pay');
  return (
    <Card
      as="article"
      className="flex flex-col gap-lg lg:sticky lg:top-xl"
      aria-labelledby="order-title"
    >
      <h2 id="order-title" className="text-h3 text-on-surface">
        {t('summaryTitle')}
      </h2>
      <dl className="flex flex-col gap-md text-body-sm">
        <div className="flex flex-col gap-xs border-b border-outline pb-md">
          <dt className="text-caption text-on-surface-variant">{t('task')}</dt>
          <dd className="text-label text-on-surface">{title}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-md">
          <dt className="text-on-surface-variant">{t('budget')}</dt>
          <dd className="text-label text-on-surface tabular-nums">{formatRwf(budgetRwf)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-md">
          <dt className="text-on-surface-variant">{t('feeRate')}</dt>
          <dd className="text-label text-on-surface tabular-nums">
            {t('feeRateValue', { percent: feePercent })}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-md border-t border-outline pt-md">
          <dt className="text-h4 text-on-surface">{t('total')}</dt>
          <dd className="text-h4 text-on-surface tabular-nums">{formatRwf(feeRwf)}</dd>
        </div>
      </dl>
      <p className="flex items-start gap-sm rounded-md border border-outline bg-surface-alt p-md text-caption text-on-surface-variant">
        <Lock className="mt-px size-4 shrink-0 text-success" strokeWidth={1.75} aria-hidden />
        {t('secure')}
      </p>
    </Card>
  );
}

/** "Simulated payment: no money is charged", shown on every payment step. */
export async function SimulatedNotice() {
  const t = await getTranslations('PostJob.simulated');
  return (
    <Alert tone="info" title={t('title')}>
      {t('text')}
    </Alert>
  );
}
