import { EmployerAccountStatus, type EmployerSummary, formatDate } from '@up-skills-hub/shared';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Badge } from '@/components/ui/badge';
import { EMPLOYER_STATUS_TONES } from './employer-format';

/**
 * AD3 Approved, Rejected and Deactivated tabs: a table on wide screens and
 * cards on phones. Each employer opens on its own page, where the actions are.
 */
export async function EmployerTable({
  employers,
  status,
}: {
  employers: EmployerSummary[];
  status: EmployerAccountStatus;
}) {
  const t = await getTranslations('AdminEmployers');
  const rejected = status === EmployerAccountStatus.REJECTED;
  const dash = <span aria-hidden>—</span>;
  const decidedOn = (employer: EmployerSummary) => {
    const iso = rejected ? employer.rejectedAt : employer.approvedAt;
    return iso ? formatDate(iso) : dash;
  };
  const decidedLabel = rejected ? t('table.rejectedOn') : t('table.approvedOn');

  return (
    <>
      <div className="hidden overflow-x-auto rounded-lg border border-outline bg-surface lg:block">
        <table className="w-full text-left">
          <caption className="sr-only">{t('table.label')}</caption>
          <thead className="border-b border-outline bg-surface-alt">
            <tr className="text-overline text-on-surface-variant uppercase">
              <th scope="col" className="px-md py-md">
                {t('table.employer')}
              </th>
              <th scope="col" className="px-md py-md">
                {t('table.contact')}
              </th>
              <th scope="col" className="px-md py-md">
                {t('table.email')}
              </th>
              <th scope="col" className="px-md py-md">
                {decidedLabel}
              </th>
              <th scope="col" className="px-md py-md">
                {rejected ? t('table.reason') : t('table.approvedBy')}
              </th>
              {rejected ? null : (
                <th scope="col" className="px-md py-md">
                  {t('table.tasksPosted')}
                </th>
              )}
              <th scope="col" className="px-md py-md">
                {t('table.status')}
              </th>
              <th scope="col" className="px-md py-md">
                <span className="sr-only">{t('table.view')}</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline">
            {employers.map((employer) => (
              <tr key={employer.id} className="text-body-sm text-on-surface">
                <th scope="row" className="px-md py-md text-label font-semibold">
                  {employer.name}
                  <span className="block text-caption font-normal text-on-surface-variant">
                    {t(`types.${employer.type}`)}
                  </span>
                </th>
                <td className="px-md py-md">{employer.contactPerson}</td>
                <td className="px-md py-md break-all">{employer.email}</td>
                <td className="px-md py-md tabular-nums whitespace-nowrap">
                  {decidedOn(employer)}
                </td>
                <td className="max-w-xs px-md py-md">
                  {rejected ? (
                    <span className="line-clamp-2">{employer.rejectionReason ?? dash}</span>
                  ) : (
                    (employer.approvedBy ?? dash)
                  )}
                </td>
                {rejected ? null : (
                  <td className="px-md py-md" title={t('table.tasksSoon')}>
                    {dash}
                    <span className="sr-only">{t('table.tasksSoon')}</span>
                  </td>
                )}
                <td className="px-md py-md">
                  <Badge tone={EMPLOYER_STATUS_TONES[employer.status]}>
                    {t(`statuses.${employer.status}`)}
                  </Badge>
                </td>
                <td className="px-md py-md text-right">
                  <Link
                    href={`/admin/employers/${employer.id}`}
                    className="inline-flex min-h-11 items-center rounded-md px-sm text-label text-primary hover:bg-primary-container focus-ring"
                    aria-label={t('table.viewEmployer', { name: employer.name })}
                  >
                    {t('table.view')}
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="flex flex-col gap-md lg:hidden">
        {employers.map((employer) => (
          <li key={employer.id}>
            <Link
              href={`/admin/employers/${employer.id}`}
              className="flex flex-col gap-sm rounded-lg border border-outline bg-surface p-lg hover:border-primary focus-ring"
            >
              <span className="flex flex-wrap items-center justify-between gap-sm">
                <span className="text-label font-semibold text-on-surface">{employer.name}</span>
                <Badge tone={EMPLOYER_STATUS_TONES[employer.status]}>
                  {t(`statuses.${employer.status}`)}
                </Badge>
              </span>
              <span className="text-body-sm text-on-surface">{employer.contactPerson}</span>
              <span className="text-body-sm break-all text-on-surface-variant">
                {employer.email}
              </span>
              <span className="text-caption text-on-surface-variant">
                {decidedLabel}: {decidedOn(employer)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
