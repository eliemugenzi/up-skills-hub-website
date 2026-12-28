import { type AdminDisputeRow, DisputeStatus, formatDate } from '@up-skills-hub/shared';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { DISPUTE_STATUS_TONES } from './dispute-format';

/**
 * AD14 disputes: a table on wide screens and cards on phones. Each opens
 * its own page with the transcript and the resolution form.
 */
export async function DisputeTable({ disputes }: { disputes: AdminDisputeRow[] }) {
  const t = await getTranslations('AdminDisputes');
  const party = (p: AdminDisputeRow['openedBy']) => (
    <span className="flex flex-wrap items-center gap-sm">
      {p.name}
      <Badge tone={p.role === 'EMPLOYER' ? 'info' : 'growth'}>{t(`roles.${p.role}`)}</Badge>
    </span>
  );
  const status = (dispute: AdminDisputeRow) => (
    <Badge tone={DISPUTE_STATUS_TONES[dispute.status]}>{t(`statuses.${dispute.status}`)}</Badge>
  );
  const open = (dispute: AdminDisputeRow) => dispute.status === DisputeStatus.OPEN;

  return (
    <>
      <div className="hidden overflow-x-auto rounded-lg border border-outline bg-surface lg:block">
        <table className="w-full text-left">
          <caption className="sr-only">{t('table.label')}</caption>
          <thead className="border-b border-outline bg-surface-alt">
            <tr className="text-overline text-on-surface-variant uppercase">
              {(['task', 'openedBy', 'against', 'reason', 'openedOn', 'status'] as const).map(
                (column) => (
                  <th key={column} scope="col" className="px-md py-md">
                    {t(`table.${column}`)}
                  </th>
                ),
              )}
              <th scope="col" className="px-md py-md text-right">
                {t('table.action')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline">
            {disputes.map((dispute) => (
              <tr key={dispute.id} className="text-body-sm text-on-surface">
                <th scope="row" className="max-w-80 px-md py-md text-label font-semibold">
                  {dispute.task.title}
                  <span className="block text-caption font-normal text-on-surface-variant">
                    {dispute.reference}
                  </span>
                </th>
                <td className="px-md py-md">{party(dispute.openedBy)}</td>
                <td className="px-md py-md">{dispute.against.name}</td>
                <td className="px-md py-md">{t(`reasons.${dispute.reason}`)}</td>
                <td className="px-md py-md whitespace-nowrap tabular-nums">
                  {formatDate(dispute.openedAt)}
                </td>
                <td className="px-md py-md">{status(dispute)}</td>
                <td className="px-md py-md text-right">
                  <Link
                    href={`/admin/disputes/${dispute.id}`}
                    aria-label={t('table.reviewDispute', { title: dispute.task.title })}
                    className={buttonVariants({
                      variant: open(dispute) ? 'secondary' : 'ghost',
                      size: 'compact',
                    })}
                  >
                    {t('table.review')}
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="flex flex-col gap-md lg:hidden">
        {disputes.map((dispute) => (
          <li key={dispute.id}>
            <Link
              href={`/admin/disputes/${dispute.id}`}
              aria-label={t('table.reviewDispute', { title: dispute.task.title })}
              className="flex flex-col gap-sm rounded-lg border border-outline bg-surface p-lg hover:border-primary focus-ring"
            >
              <span className="flex flex-wrap items-center justify-between gap-sm">
                <span className="text-label font-semibold text-on-surface">
                  {dispute.task.title}
                </span>
                {status(dispute)}
              </span>
              <span className="text-body-sm text-on-surface">
                {dispute.openedBy.name} ({t(`roles.${dispute.openedBy.role}`)}) →{' '}
                {dispute.against.name}
              </span>
              <span className="text-caption text-on-surface-variant">
                {t(`reasons.${dispute.reason}`)} · {formatDate(dispute.openedAt)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
