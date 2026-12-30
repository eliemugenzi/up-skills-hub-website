import {
  formatDate,
  formatRwf,
  type Receipt,
  type SiteContent,
  formatPhone,
} from '@up-skills-hub/shared';
import { getTranslations } from 'next-intl/server';
import { Logo } from '@/components/brand/logo';
import { ButtonLink } from '@/components/ui/button';
import { PrintButton } from './print-button';

/**
 * The posting fee receipt (FR-EMP-04): Up Skills Hub's details, who paid,
 * what for, and how. Printable; the browser's "Save as PDF" makes the file.
 */
export async function ReceiptView({
  receipt,
  contact,
}: {
  receipt: Receipt;
  contact: SiteContent['contact'];
}) {
  const t = await getTranslations('PostJob');
  const { payment, task, employer } = receipt;
  const rows: [string, string][] = [
    [t('receipt.receiptNo'), payment.reference],
    [t('receipt.date'), formatDate(payment.paidAt ?? payment.createdAt)],
    [t('receipt.method'), t(`methods.${payment.method}`)],
    ...(payment.phone
      ? ([[t('receipt.phone'), formatPhone(payment.phone)]] as [string, string][])
      : []),
  ];

  return (
    <main className="min-h-screen bg-surface-alt px-lg py-2xl print:bg-surface print:p-0">
      <div className="mx-auto flex max-w-document flex-col gap-lg">
        <div className="flex flex-wrap items-center justify-between gap-md print:hidden">
          <ButtonLink href="/employer" variant="ghost">
            {t('receipt.back')}
          </ButtonLink>
          <PrintButton label={t('receipt.print')} />
        </div>

        <article
          aria-labelledby="receipt-title"
          className="flex flex-col gap-xl rounded-lg border border-outline bg-surface p-xl print:border-0 print:p-0"
        >
          <header className="flex flex-col gap-lg border-b border-outline pb-lg sm:flex-row sm:items-start sm:justify-between">
            <Logo />
            <div className="flex flex-col gap-xs sm:text-right">
              <h1 id="receipt-title" className="text-h2-mobile text-on-surface">
                {t('receipt.title')}
              </h1>
              <p className="text-label text-on-surface tabular-nums">{payment.reference}</p>
            </div>
          </header>

          <p className="rounded-md bg-info-container p-md text-label text-info">
            {t('receipt.simulated')}
          </p>

          <div className="grid gap-lg sm:grid-cols-2">
            <section className="flex flex-col gap-xs">
              <h2 className="text-overline text-on-surface-variant uppercase">
                {t('receipt.from')}
              </h2>
              <p className="text-label text-on-surface">{t('receipt.company')}</p>
              <p className="text-body-sm text-on-surface-variant">{contact.address}</p>
              <p className="text-body-sm text-on-surface-variant">{contact.email}</p>
              <p className="text-body-sm text-on-surface-variant">{formatPhone(contact.phone)}</p>
            </section>
            <section className="flex flex-col gap-xs">
              <h2 className="text-overline text-on-surface-variant uppercase">
                {t('receipt.billedTo')}
              </h2>
              <p className="text-label text-on-surface">{employer.name}</p>
              {employer.tin ? (
                <p className="text-body-sm text-on-surface-variant">
                  {t('receipt.tin', { tin: employer.tin })}
                </p>
              ) : null}
            </section>
          </div>

          <dl className="grid gap-md sm:grid-cols-2">
            {rows.map(([label, value]) => (
              <div key={label} className="flex flex-col gap-xs">
                <dt className="text-caption text-on-surface-variant">{label}</dt>
                <dd className="text-label text-on-surface tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>

          <table className="w-full text-left text-body-sm">
            <thead className="border-b border-outline">
              <tr className="text-overline text-on-surface-variant uppercase">
                <th scope="col" className="py-sm">
                  {t('receipt.description')}
                </th>
                <th scope="col" className="py-sm text-right">
                  {t('receipt.amount')}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-outline align-top">
                <td className="py-md pr-md">
                  <p className="text-label text-on-surface">
                    {t('receipt.line', { reference: task.reference, title: task.title })}
                  </p>
                  <p className="text-caption text-on-surface-variant">
                    {t('receipt.budgetNote', { budget: formatRwf(task.budgetRwf) })}
                  </p>
                </td>
                <td className="py-md text-right text-label text-on-surface tabular-nums">
                  {formatRwf(payment.amountRwf)}
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" className="pt-md text-h4 text-on-surface">
                  {t('receipt.total')}
                </th>
                <td className="pt-md text-right text-h4 text-on-surface tabular-nums">
                  {formatRwf(payment.amountRwf)}
                </td>
              </tr>
            </tfoot>
          </table>

          {payment.refundedAt ? (
            <p className="rounded-md bg-warning-container p-md text-label text-warning">
              {t('receipt.refunded', { date: formatDate(payment.refundedAt) })}
            </p>
          ) : null}
        </article>
      </div>
    </main>
  );
}
