import {
  type Applicant,
  ApplicationStatus,
  districtName,
  formatRwf,
  MemberKind,
} from '@up-skills-hub/shared';
import { ArrowUpRight, ImageIcon } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { ApplicantActions } from './applicant-actions';
import { ApplicantRating } from './applicant-rating';
import { APPLICATION_TONES } from './applicants-format';

/**
 * The E3 side panel: who the applicant is, their terms, cover message,
 * skills and first portfolio projects, with Hire and Decline while the task
 * is open. Never phone or email (FR-PRF-02).
 */
export async function ApplicantDetail({
  applicant,
  taskTitle,
  budgetRwf,
  canHire,
  otherApplicants,
}: {
  applicant: Applicant;
  taskTitle: string;
  budgetRwf: number;
  canHire: boolean;
  otherApplicants: number;
}) {
  const t = await getTranslations('Applicants');
  const tLevel = await getTranslations('Talent.profile.level');
  const { trainee } = applicant;
  const district = districtName(trainee.district);
  const tone = APPLICATION_TONES[applicant.status];
  const terms = [
    formatRwf(applicant.proposedPriceRwf ?? budgetRwf),
    applicant.deliveryDays ? t('days', { count: applicant.deliveryDays }) : null,
  ].filter(Boolean);
  const actionable =
    canHire &&
    applicant.status !== ApplicationStatus.SELECTED &&
    applicant.status !== ApplicationStatus.NOT_SELECTED;

  return (
    <section
      aria-labelledby="applicant-name"
      className="flex flex-col gap-lg rounded-lg border border-outline bg-surface p-lg lg:p-xl"
    >
      <div className="flex items-start gap-md">
        <Avatar name={trainee.fullName} src={trainee.photoUrl} size="lg" unoptimized />
        <div className="flex min-w-0 flex-col gap-xs">
          <h2
            id="applicant-name"
            className="flex flex-wrap items-center gap-sm text-h3 text-on-surface"
          >
            {trainee.fullName}
            {trainee.kind === MemberKind.INTERN ? <Badge tone="growth">{t('intern')}</Badge> : null}
            {tone ? <Badge tone={tone}>{t(`status.${applicant.status}`)}</Badge> : null}
          </h2>
          {trainee.headline || district ? (
            <p className="text-body-sm text-on-surface-variant">
              {[trainee.headline, district].filter(Boolean).join(' · ')}
            </p>
          ) : null}
          <ApplicantRating trainee={trainee} />
        </div>
      </div>

      <div className="flex flex-col gap-xs">
        <p className="text-caption text-on-surface-variant">
          {applicant.proposedPriceRwf ? t('proposedTerms') : t('postedBudget')}
        </p>
        <p className="text-h4 text-on-surface tabular-nums">{terms.join(' · ')}</p>
      </div>

      <div className="flex flex-col gap-md border-y border-outline py-md sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-sm">
          {actionable ? (
            <ApplicantActions
              applicant={applicant}
              taskTitle={taskTitle}
              budgetRwf={budgetRwf}
              otherApplicants={otherApplicants}
            />
          ) : null}
        </div>
        {trainee.slug ? (
          <Link
            href={`/talent/${trainee.slug}`}
            target="_blank"
            rel="noopener"
            className="inline-flex min-h-11 items-center gap-xs rounded-md text-label text-primary hover:underline focus-ring"
          >
            {t('viewProfile')}
            <ArrowUpRight className="size-4" strokeWidth={1.75} aria-hidden />
            <span className="sr-only">{t('newTab')}</span>
          </Link>
        ) : (
          <p className="text-caption text-on-surface-variant">{t('noPublicProfile')}</p>
        )}
      </div>

      <div className="flex flex-col gap-sm">
        <h3 className="text-h4 text-on-surface">{t('cover')}</h3>
        <p className="text-body-md whitespace-pre-line text-on-surface">{applicant.coverMessage}</p>
      </div>

      {trainee.skills.length ? (
        <div className="flex flex-col gap-sm border-t border-outline pt-lg">
          <h3 className="text-h4 text-on-surface">{t('skills')}</h3>
          <ul className="flex flex-wrap gap-sm">
            {trainee.skills.map((skill) => (
              <li
                key={skill.id}
                className="inline-flex h-7 items-center rounded-full border border-outline px-md text-caption text-on-surface"
              >
                {skill.name}
                <span aria-hidden className="px-xs">
                  ·
                </span>
                <span className="text-primary">{tLevel(skill.level)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {trainee.portfolio.length ? (
        <div className="flex flex-col gap-sm border-t border-outline pt-lg">
          <h3 className="text-h4 text-on-surface">{t('portfolio')}</h3>
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-md sm:grid-cols-3">
            {trainee.portfolio.map((project, index) => (
              <li
                key={`${project.title}-${index}`}
                className="flex flex-col overflow-hidden rounded-md border border-outline bg-surface-alt"
              >
                <div className="relative aspect-video bg-surface-alt">
                  {project.imageUrl ? (
                    <Image
                      src={project.imageUrl}
                      alt={t('projectImage', { title: project.title })}
                      fill
                      sizes="(min-width: 1024px) 180px, 100vw"
                      className="object-cover"
                      unoptimized
                    />
                  ) : (
                    <span className="flex h-full items-center justify-center text-on-surface-variant">
                      <ImageIcon className="size-6" strokeWidth={1.75} aria-hidden />
                    </span>
                  )}
                </div>
                <p className="p-sm text-caption text-on-surface">{project.title}</p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
