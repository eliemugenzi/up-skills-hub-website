import { type RegistrationSummary } from '@up-skills-hub/shared';
import { FileText } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/cn';
import {
  choicesSummary,
  mainMode,
  registrationsHref,
  type RegistrationsView,
  STATUS_TONES,
  submittedWhen,
  TRACK_TONES,
} from './registration-format';

/** Ad7 left column: one row per registration; the selected one is highlighted. */
export async function RegistrationList({
  registrations,
  view,
  selectedId,
}: {
  registrations: RegistrationSummary[];
  view: RegistrationsView;
  selectedId: string | null;
}) {
  const t = await getTranslations('AdminRegistrations');
  return (
    <ul
      aria-label={t('listLabel')}
      className="overflow-hidden rounded-lg border border-outline bg-surface"
    >
      {registrations.map((registration) => {
        const selected = registration.id === selectedId;
        const when = submittedWhen(registration.createdAt);
        const mode = mainMode(registration);
        return (
          <li key={registration.id} className="border-b border-outline last:border-b-0">
            <Link
              href={registrationsHref(view, registration.id)}
              scroll={false}
              aria-current={selected ? 'true' : undefined}
              className={cn(
                'flex flex-col gap-sm border-l-4 px-lg py-md transition-colors duration-120 ease-out focus-ring',
                selected
                  ? 'border-l-primary bg-primary-container/40'
                  : 'border-l-transparent hover:bg-surface-alt',
              )}
            >
              <span className="flex flex-wrap items-center gap-sm">
                <span className="text-label text-on-surface">{registration.fullName}</span>
                <Badge tone={TRACK_TONES[registration.track]}>
                  {t(`tracks.${registration.track}`)}
                </Badge>
                <Badge tone={STATUS_TONES[registration.status]} className="ml-auto">
                  {t(`statuses.${registration.status}`)}
                </Badge>
              </span>
              <span className="text-body-sm text-on-surface">
                {choicesSummary(registration.choices)}
              </span>
              <span className="flex items-center gap-md text-caption text-on-surface-variant">
                {mode ? <span>{t(`modes.${mode}`)}</span> : null}
                <span>
                  {when.day === 'date'
                    ? `${when.date}, ${when.time}`
                    : t(when.day, { time: when.time })}
                </span>
                {registration.hasPaymentProof ? (
                  <span className="ml-auto inline-flex items-center gap-xs text-primary">
                    <FileText className="size-4" strokeWidth={1.75} aria-hidden />
                    <span aria-hidden>{t('proof')}</span>
                    <span className="sr-only">{t('proofLabel')}</span>
                  </span>
                ) : null}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
