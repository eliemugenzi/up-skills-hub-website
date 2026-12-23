import { type EmployerSummary, formatDate } from '@up-skills-hub/shared';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { kigaliTime } from '@/components/admin/registrations/registration-format';
import { Badge } from '@/components/ui/badge';
import { EmployerActions } from './employer-actions';
import { EmployerFields } from './employer-fields';
import { EMPLOYER_TYPE_TONES } from './employer-format';

/** AD3 Pending tab: one request with everything needed to decide, and Reject / Approve. */
export async function EmployerRequestCard({ employer }: { employer: EmployerSummary }) {
  const t = await getTranslations('AdminEmployers');
  return (
    <article
      aria-labelledby={`employer-${employer.id}`}
      className="flex flex-col gap-lg rounded-lg border border-outline bg-surface p-lg sm:p-xl"
    >
      <div className="flex flex-col gap-md sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-col gap-xs">
          <div className="flex flex-wrap items-center gap-sm">
            <h2 id={`employer-${employer.id}`} className="text-h3 text-on-surface">
              <Link
                href={`/admin/employers/${employer.id}`}
                className="underline-offset-4 hover:underline focus-ring"
              >
                {employer.name}
              </Link>
            </h2>
            <Badge tone={EMPLOYER_TYPE_TONES[employer.type]}>{t(`types.${employer.type}`)}</Badge>
          </div>
          <p className="text-caption text-on-surface-variant">
            {t('submitted', {
              date: formatDate(employer.requestedAt),
              time: kigaliTime(employer.requestedAt),
            })}
          </p>
        </div>
        <EmployerActions employer={employer} />
      </div>
      <div className="border-t border-outline pt-lg">
        <EmployerFields employer={employer} />
      </div>
      <div className="flex flex-col gap-xs rounded-md bg-surface-alt p-md">
        <p className="text-caption text-on-surface-variant">{t('fields.description')}</p>
        <p className="text-body-md whitespace-pre-line text-on-surface">{employer.description}</p>
      </div>
    </article>
  );
}
