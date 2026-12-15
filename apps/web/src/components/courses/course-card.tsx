import { type Course, formatRwf } from '@up-skills-hub/shared';
import { Clock } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ContentIcon } from '@/components/ui/content-icon';
import { IconCircle } from '@/components/ui/icon-circle';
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
          {course.duration}
        </span>
        <span className="text-h4 text-on-surface tabular-nums">
          {course.monthlyFee === null
            ? t('feeOnRequest')
            : t('perMonth', { fee: formatRwf(course.monthlyFee) })}
        </span>
      </div>
      {action === 'enroll' ? (
        <ButtonLink
          href={`/courses/${course.slug}/apply`}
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
