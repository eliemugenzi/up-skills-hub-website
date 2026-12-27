import { type EmployerTask, formatDate, formatRwf, type Payment } from '@up-skills-hub/shared';
import { Check, Circle, Clock, Download } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { type ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/cn';

type StepState = 'done' | 'current' | 'next';

function TimelineStep({
  state,
  title,
  text,
  badge,
  last = false,
}: {
  state: StepState;
  title: string;
  text: string;
  badge?: ReactNode;
  last?: boolean;
}) {
  const Icon = state === 'done' ? Check : state === 'current' ? Clock : Circle;
  return (
    <li className="relative flex gap-md pb-lg last:pb-0">
      {last ? null : (
        <span className="absolute top-8 bottom-0 left-4 w-px bg-outline" aria-hidden />
      )}
      <span
        className={cn(
          'relative inline-flex size-8 shrink-0 items-center justify-center rounded-full',
          state === 'done' && 'bg-success-container text-success',
          state === 'current' && 'bg-info-container text-info',
          state === 'next' && 'border border-outline bg-surface text-on-surface-variant',
        )}
        aria-hidden
      >
        <Icon className={state === 'next' ? 'size-2.5 fill-current' : 'size-4'} strokeWidth={2} />
      </span>
      <span className="flex flex-col gap-xs">
        <span
          className={cn(
            'flex flex-wrap items-center gap-sm text-label',
            state === 'next' ? 'text-on-surface-variant' : 'text-on-surface',
          )}
        >
          {title}
          {badge}
        </span>
        <span className="text-caption text-on-surface-variant">{text}</span>
      </span>
    </li>
  );
}

/**
 * M7 Payment received (FR-PST-03, FR-EMP-04): the fee's amount, method,
 * reference and date, what happens next, and the receipt.
 */
export async function PaymentReceived({ task, payment }: { task: EmployerTask; payment: Payment }) {
  const t = await getTranslations('PostJob');
  const amount = formatRwf(payment.amountRwf);
  const method = t(`methods.${payment.method}`);
  return (
    <Card
      as="article"
      className="mx-auto flex w-full max-w-form flex-col items-center gap-xl text-center"
      aria-labelledby="done-title"
    >
      <span className="inline-flex size-16 items-center justify-center rounded-full bg-success-container text-success">
        <Check className="size-8" strokeWidth={2} aria-hidden />
      </span>
      <div className="flex flex-col gap-sm">
        <h2 id="done-title" className="text-h2-mobile text-on-surface lg:text-h2">
          {t('done.title')}
        </h2>
        <p className="text-body-sm text-on-surface-variant tabular-nums">
          {t('done.facts', {
            amount,
            method,
            reference: payment.reference,
            date: formatDate(payment.paidAt ?? payment.createdAt),
          })}
        </p>
        <Badge tone="info" className="self-center">
          {t('simulated.badge')}
        </Badge>
      </div>

      <section
        aria-label={t('done.timelineLabel')}
        className="w-full rounded-lg border border-outline bg-surface-alt p-lg text-left"
      >
        <ol>
          <TimelineStep
            state="done"
            title={t('done.posted')}
            text={t('done.postedText', { title: task.title, budget: formatRwf(task.budgetRwf) })}
          />
          <TimelineStep
            state="done"
            title={t('done.paid')}
            text={t('done.paidText', { amount, method })}
          />
          <TimelineStep
            state="current"
            title={t('done.approval')}
            text={t('done.approvalText')}
            badge={<Badge tone="info">{t('done.inProgress')}</Badge>}
          />
          <TimelineStep state="next" title={t('done.apply')} text={t('done.applyText')} last />
        </ol>
      </section>

      <p className="text-body-sm text-on-surface-variant">{t('done.email')}</p>
      <div className="flex flex-col gap-sm sm:flex-row">
        <ButtonLink href="/employer/jobs">{t('done.myJobs')}</ButtonLink>
        <ButtonLink href={`/receipts/${payment.id}`} variant="secondary">
          <Download className="size-4" strokeWidth={1.75} aria-hidden />
          {t('done.receipt')}
        </ButtonLink>
      </div>
    </Card>
  );
}
