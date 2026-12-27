import { type EmployerFeeRow, formatDate, formatRwf } from '@up-skills-hub/shared';
import { FileText } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { PAYMENT_STATUS_TONES } from '@/components/admin/payments/payment-format';
import { Badge } from '@/components/ui/badge';

const columns = ['date', 'task', 'amount', 'method', 'reference', 'status'] as const;

/** E6 Posting fees (FR-EMP-04): a table from 1024px, a list below. */
export async function FeeTable({ rows }: { rows: EmployerFeeRow[] }) {
  const t = await getTranslations('EmployerPayments');
  const receipt = (row: EmployerFeeRow) =>
    row.hasReceipt ? (
      <Link
        href={`/receipts/${row.paymentId}`}
        className="inline-flex min-h-11 items-center gap-xs rounded-sm text-label text-primary hover:underline focus-ring"
      >
        <FileText className="size-4" strokeWidth={1.75} aria-hidden />
        <span aria-hidden>{t('fees.view')}</span>
        <span className="sr-only">{t('fees.viewFor', { title: row.taskTitle })}</span>
      </Link>
    ) : (
      <span aria-hidden className="text-on-surface-variant">
        —
      </span>
    );
  const status = (row: EmployerFeeRow) => (
    <Badge tone={PAYMENT_STATUS_TONES[row.status]}>{t(`feeStatus.${row.status}`)}</Badge>
  );
  return (
    <div className="overflow-hidden rounded-lg border border-outline bg-surface">
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full text-left">
          <caption className="sr-only">{t('fees.caption')}</caption>
          <thead className="border-b border-outline bg-surface-alt">
            <tr className="text-overline text-on-surface-variant uppercase">
              {columns.map((column) => (
                <th key={column} scope="col" className="px-md py-md">
                  {t(`fees.${column}`)}
                </th>
              ))}
              <th scope="col" className="px-md py-md text-right">
                {t('fees.receipt')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline">
            {rows.map((row) => (
              <tr key={row.paymentId} className="text-body-sm text-on-surface">
                <td className="px-md py-md whitespace-nowrap tabular-nums">
                  {formatDate(row.date)}
                </td>
                <th scope="row" className="max-w-56 px-md py-md text-label font-semibold">
                  {row.taskTitle}
                </th>
                <td className="px-md py-md font-semibold whitespace-nowrap tabular-nums">
                  {formatRwf(row.amountRwf)}
                </td>
                <td className="px-md py-md whitespace-nowrap">{t(`feeMethods.${row.method}`)}</td>
                <td className="px-md py-md font-mono text-caption">{row.reference}</td>
                <td className="px-md py-md">{status(row)}</td>
                <td className="px-md py-md text-right">{receipt(row)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="flex flex-col divide-y divide-outline lg:hidden">
        {rows.map((row) => (
          <li key={row.paymentId} className="flex flex-col gap-xs p-lg">
            <span className="flex flex-wrap items-start justify-between gap-sm">
              <span className="text-label font-semibold text-on-surface">{row.taskTitle}</span>
              {status(row)}
            </span>
            <span className="text-body-sm font-semibold text-on-surface tabular-nums">
              {formatRwf(row.amountRwf)} · {t(`feeMethods.${row.method}`)}
            </span>
            <span className="font-mono text-caption text-on-surface-variant">{row.reference}</span>
            <span className="flex flex-wrap items-center justify-between gap-sm">
              <span className="text-caption text-on-surface-variant">{formatDate(row.date)}</span>
              {receipt(row)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
