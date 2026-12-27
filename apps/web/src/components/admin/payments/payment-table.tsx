import { type AdminPayment, formatDate, formatRwf, TaskStatus } from '@up-skills-hub/shared';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { kigaliTime } from '@/components/admin/registrations/registration-format';
import { Badge } from '@/components/ui/badge';
import { PAYMENT_STATUS_TONES } from './payment-format';
import { RefundPayment } from './refund-payment';

/**
 * Tasks that reached AD4 (paid once) have a review page; drafts that were
 * never paid, or were thrown away unpaid, do not.
 */
const reviewable = (payment: AdminPayment) =>
  payment.paidAt !== null ||
  (payment.task.status !== TaskStatus.PENDING_PAYMENT &&
    payment.task.status !== TaskStatus.CANCELLED);

/** AD6 transactions: a table on wide screens and cards on phones. */
export async function PaymentTable({ payments }: { payments: AdminPayment[] }) {
  const t = await getTranslations('AdminPayments');
  const when = (iso: string) => `${formatDate(iso)}, ${kigaliTime(iso)}`;
  const status = (payment: AdminPayment) => (
    <span className="flex flex-col items-start gap-xs">
      <Badge tone={PAYMENT_STATUS_TONES[payment.status]}>{t(`statuses.${payment.status}`)}</Badge>
      {payment.failure ? (
        <span className="text-caption text-on-surface-variant">
          {t(`failures.${payment.failure}`)}
        </span>
      ) : null}
      {payment.refundReason ? (
        <span className="text-caption text-on-surface-variant">
          {t(`refundReasons.${payment.refundReason}`)}
        </span>
      ) : null}
    </span>
  );
  const task = (payment: AdminPayment) =>
    reviewable(payment) ? (
      <Link
        href={`/admin/tasks/${payment.task.id}`}
        className="rounded-sm text-primary underline-offset-2 hover:underline focus-ring"
      >
        {payment.task.title}
      </Link>
    ) : (
      payment.task.title
    );
  const refund = (payment: AdminPayment) =>
    payment.refundable ? (
      <RefundPayment
        payment={{
          id: payment.id,
          reference: payment.reference,
          amount: formatRwf(payment.amountRwf),
          employer: payment.employer.name,
          task: payment.task.title,
        }}
      />
    ) : null;

  return (
    <>
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full text-left">
          <caption className="sr-only">{t('table.label')}</caption>
          <thead className="border-b border-outline bg-surface-alt">
            <tr className="text-overline text-on-surface-variant uppercase">
              {(
                ['date', 'employer', 'task', 'amount', 'method', 'reference', 'status'] as const
              ).map((column) => (
                <th key={column} scope="col" className="px-md py-md">
                  {t(`table.${column}`)}
                </th>
              ))}
              <th scope="col" className="px-md py-md text-right">
                <span className="sr-only">{t('table.action')}</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline">
            {payments.map((payment) => (
              <tr key={payment.id} className="text-body-sm text-on-surface">
                <td className="px-md py-md whitespace-nowrap tabular-nums">
                  {when(payment.createdAt)}
                </td>
                <th scope="row" className="px-md py-md text-label font-semibold">
                  {payment.employer.name}
                </th>
                <td className="max-w-56 px-md py-md">{task(payment)}</td>
                <td className="px-md py-md font-semibold whitespace-nowrap tabular-nums">
                  {formatRwf(payment.amountRwf)}
                </td>
                <td className="px-md py-md whitespace-nowrap">{t(`methods.${payment.method}`)}</td>
                <td className="px-md py-md font-mono text-caption">{payment.reference}</td>
                <td className="px-md py-md">{status(payment)}</td>
                <td className="px-md py-md text-right">{refund(payment)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="flex flex-col divide-y divide-outline lg:hidden">
        {payments.map((payment) => (
          <li key={payment.id} className="flex flex-col gap-sm p-lg">
            <span className="flex flex-wrap items-start justify-between gap-sm">
              <span className="text-label font-semibold text-on-surface">
                {payment.employer.name}
              </span>
              {status(payment)}
            </span>
            <span className="text-body-sm text-on-surface">{task(payment)}</span>
            <span className="text-body-sm font-semibold text-on-surface tabular-nums">
              {formatRwf(payment.amountRwf)} · {t(`methods.${payment.method}`)}
            </span>
            <span className="font-mono text-caption text-on-surface-variant">
              {payment.reference}
            </span>
            <span className="flex flex-wrap items-center justify-between gap-sm">
              <span className="text-caption text-on-surface-variant">
                {when(payment.createdAt)}
              </span>
              {refund(payment)}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}
