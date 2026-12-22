import {
  type Course,
  formatRwf,
  type InternshipProgram,
  type Program,
} from '@up-skills-hub/shared';
import { Clock } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ContentIcon } from '@/components/ui/content-icon';
import { IconCircle } from '@/components/ui/icon-circle';
import { formatDuration, formatFee } from './program-format';
import { StartAnytimeBadge } from './start-anytime-badge';

/**
 * Program card (DESIGN.md §7): icon tile, green "Start Anytime" pill, teal
 * category overline, name, 2-line description, duration and the fee per
 * month, and a full-width primary action.
 * - `enroll` (Home, FR-HOME-03): "Register" opens the registration form.
 * - `details` (Programs page, FR-CRS-01): "View Program".
 */
export async function CourseCard({
  course,
  action = 'enroll',
  headingLevel = 3,
  showCategory = true,
}: {
  course: Course;
  action?: 'enroll' | 'details';
  headingLevel?: 2 | 3;
  showCategory?: boolean;
}) {
  const t = await getTranslations('CourseCard');
  const Heading = headingLevel === 2 ? 'h2' : 'h3';

  return (
    <Card as="article" interactive className="flex h-full flex-col gap-lg">
      <div className="flex items-center justify-between gap-sm">
        <IconCircle>
          <ContentIcon name={course.icon} />
        </IconCircle>
        {course.startAnytime ? <StartAnytimeBadge /> : null}
      </div>
      <div className="flex flex-1 flex-col gap-xs">
        {showCategory ? (
          <p className="text-overline text-accent uppercase">
            {t(`categories.${course.category}`)}
          </p>
        ) : null}
        <Heading className="text-h4 text-on-surface">{course.name}</Heading>
        <p className="line-clamp-2 text-body-sm text-on-surface-variant">
          {course.shortDescription}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-sm border-t border-outline pt-sm">
        <span className="inline-flex items-center gap-xs text-caption text-on-surface-variant">
          <Clock className="size-4 text-primary" strokeWidth={1.75} aria-hidden />
          <span className="sr-only">{t('duration')}: </span>
          {formatDuration(t, course.duration)}
        </span>
        <span className="text-h4 text-on-surface tabular-nums">
          {formatFee(t, course.fee, course.paymentFrequency)}
        </span>
      </div>
      {action === 'enroll' ? (
        <ButtonLink
          href={`/register?program=${course.slug}`}
          fullWidth
          aria-label={t('enrollIn', { course: course.name })}
        >
          {t('enroll')}
        </ButtonLink>
      ) : (
        <ButtonLink
          href={`/courses/${course.slug}`}
          fullWidth
          aria-label={t('detailsFor', { course: course.name })}
        >
          {t('viewDetails')}
        </ButtonLink>
      )}
    </Card>
  );
}

/**
 * The Academic Internship in the catalogue: no monthly fee, so it shows the
 * free program fee and the mentorship & certificate fee of each level, and
 * links to /internship.
 */
export async function InternshipProgramCard({
  program,
  headingLevel = 3,
  showCategory = true,
}: {
  program: InternshipProgram;
  headingLevel?: 2 | 3;
  showCategory?: boolean;
}) {
  const t = await getTranslations('CourseCard');
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  const programFee = program.levels[0]?.programFee ?? 0;

  return (
    <Card as="article" interactive className="flex h-full flex-col gap-lg">
      <div className="flex items-center justify-between gap-sm">
        <IconCircle>
          <ContentIcon name={program.icon} />
        </IconCircle>
        <span className="text-label text-secondary tabular-nums">
          {t('internship.programFee', { fee: formatRwf(programFee) })}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-xs">
        {showCategory ? (
          <p className="text-overline text-accent uppercase">
            {t(`categories.${program.category}`)}
          </p>
        ) : null}
        <Heading className="text-h4 text-on-surface">{program.name}</Heading>
        <p className="line-clamp-2 text-body-sm text-on-surface-variant">
          {program.shortDescription}
        </p>
      </div>
      <div className="flex flex-col gap-xs border-t border-outline pt-sm">
        <p className="inline-flex items-center gap-xs text-caption text-on-surface-variant">
          <Clock className="size-4 text-primary" strokeWidth={1.75} aria-hidden />
          <span className="sr-only">{t('duration')}: </span>
          {program.durationNote}
        </p>
        <p className="text-caption text-on-surface-variant">{t('internship.levelFees')}</p>
        <ul className="flex flex-col gap-xs">
          {program.levels.map((level) => (
            <li
              key={level.level}
              className="flex items-center justify-between gap-sm text-label text-on-surface"
            >
              <span>{level.level}</span>
              <span className="tabular-nums">{formatRwf(level.mentorshipFee)}</span>
            </li>
          ))}
        </ul>
      </div>
      <ButtonLink
        href="/internship"
        fullWidth
        aria-label={t('internship.viewFor', { course: program.name })}
      >
        {t('internship.view')}
      </ButtonLink>
    </Card>
  );
}

/** A catalogue entry: the training program card, or the internship card. */
export async function ProgramCard({
  program,
  action,
  headingLevel,
  showCategory,
}: {
  program: Program;
  action?: 'enroll' | 'details';
  headingLevel?: 2 | 3;
  showCategory?: boolean;
}) {
  return program.kind === 'INTERNSHIP' ? (
    <InternshipProgramCard
      program={program}
      headingLevel={headingLevel}
      showCategory={showCategory}
    />
  ) : (
    <CourseCard
      course={program}
      action={action}
      headingLevel={headingLevel}
      showCategory={showCategory}
    />
  );
}
