import { type Applicant, ApplicationStatus, formatRwf } from '@up-skills-hub/shared';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/cn';
import { ApplicantRating } from './applicant-rating';
import { APPLICATION_TONES } from './applicants-format';
import { ShortlistButton } from './shortlist-button';

/**
 * One applicant in the E3 list: photo, name, headline, rating or "New
 * talent", proposed terms and the start of the cover message. The whole card
 * opens the applicant; the star shortlists without opening.
 */
export async function ApplicantListItem({
  applicant,
  href,
  selected,
  budgetRwf,
  canReview,
}: {
  applicant: Applicant;
  href: string;
  selected: boolean;
  budgetRwf: number;
  canReview: boolean;
}) {
  const t = await getTranslations('Applicants');
  const tone = APPLICATION_TONES[applicant.status];
  const terms = [
    formatRwf(applicant.proposedPriceRwf ?? budgetRwf),
    applicant.deliveryDays ? t('days', { count: applicant.deliveryDays }) : null,
  ].filter(Boolean);
  const reviewable =
    canReview &&
    (applicant.status === ApplicationStatus.PENDING ||
      applicant.status === ApplicationStatus.SHORTLISTED);

  return (
    <article
      className={cn(
        'relative flex flex-col gap-sm rounded-lg border bg-surface p-md transition-colors',
        selected ? 'border-2 border-primary' : 'border-outline hover:border-primary',
      )}
    >
      <div className="flex items-start gap-md">
        <Avatar name={applicant.trainee.fullName} src={applicant.trainee.photoUrl} unoptimized />
        <div className="flex min-w-0 flex-1 flex-col">
          <h3 className="text-label font-semibold text-on-surface">
            <Link
              href={href}
              scroll={false}
              aria-current={selected ? 'true' : undefined}
              className="rounded-sm after:absolute after:inset-0 after:rounded-lg focus-ring"
            >
              {applicant.trainee.fullName}
            </Link>
          </h3>
          {applicant.trainee.headline ? (
            <p className="truncate text-caption text-on-surface-variant">
              {applicant.trainee.headline}
            </p>
          ) : null}
        </div>
        {reviewable ? (
          <ShortlistButton
            applicationId={applicant.id}
            name={applicant.trainee.fullName}
            shortlisted={applicant.status === ApplicationStatus.SHORTLISTED}
          />
        ) : tone ? (
          <Badge tone={tone}>{t(`status.${applicant.status}`)}</Badge>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-sm">
        <ApplicantRating trainee={applicant.trainee} />
        <p className="text-caption text-on-surface tabular-nums">{terms.join(' · ')}</p>
      </div>
      <p className="truncate text-body-sm text-on-surface-variant">{applicant.coverMessage}</p>
    </article>
  );
}
