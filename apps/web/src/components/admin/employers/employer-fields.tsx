import { type EmployerSummary, formatPhone } from '@up-skills-hub/shared';
import { ExternalLink } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

/** AD3: the contact facts of a request, in the order the design shows them. */
export async function EmployerFields({
  employer,
  layout = 'wide',
}: {
  employer: EmployerSummary;
  /** `wide`: one row on large screens (the Pending cards); `narrow`: a panel beside others. */
  layout?: 'wide' | 'narrow';
}) {
  const t = await getTranslations('AdminEmployers');
  const rows: { label: string; value: React.ReactNode }[] = [
    { label: t('fields.contactPerson'), value: employer.contactPerson },
    { label: t('fields.email'), value: employer.email ?? t('notProvided') },
    {
      label: t('fields.phone'),
      value: employer.phone ? formatPhone(employer.phone) : t('notProvided'),
    },
    {
      label: t('fields.tin'),
      value: employer.tin ?? <span className="text-on-surface-variant">{t('notProvided')}</span>,
    },
    {
      label: t('fields.website'),
      value: employer.website ? (
        <a
          href={employer.website}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-xs break-all text-primary underline-offset-2 hover:underline focus-ring"
        >
          {employer.website.replace(/^https?:\/\//, '')}
          <ExternalLink className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
          <span className="sr-only">{t('opensInNewTab')}</span>
        </a>
      ) : (
        <span className="text-on-surface-variant">{t('notProvided')}</span>
      ),
    },
  ];
  return (
    <dl
      className={
        layout === 'wide'
          ? 'grid gap-lg sm:grid-cols-2 lg:grid-cols-5'
          : 'grid gap-lg sm:grid-cols-2 xl:grid-cols-3'
      }
    >
      {rows.map((row) => (
        <div key={row.label} className="flex min-w-0 flex-col gap-xs">
          <dt className="text-caption text-on-surface-variant">{row.label}</dt>
          <dd className="text-body-md wrap-anywhere text-on-surface">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}
