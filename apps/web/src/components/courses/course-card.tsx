import { type Course, formatRwf } from '@up-skills-hub/shared';
import { Clock } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ContentIcon } from '@/components/ui/content-icon';
import { IconCircle } from '@/components/ui/icon-circle';
import { lowestPrice } from './course-price';

/**
 * Course card (DESIGN.md §6): icon tile, "Start Anytime" pill, name, 2-line
 * description, duration and fee, and a full-width action.
 * - `enroll` (Home, FR-HOME-03): "Enroll" opens the application form.
 * - `details` (Courses page, FR-CRS-01): "View Course Details".
 */
export async function CourseCard({
  course,
  action = 'enroll',
  headingLevel = 3,
  showCategory = false,
  showModes = false,
}: {
  course: Course;
  action?: 'enroll' | 'details';
  headingLevel?: 2 | 3;
  showCategory?: boolean;
  showModes?: boolean;
}) {
  const [t, common] = await Promise.all([getTranslations('CourseCard'), getTranslations('Common')]);
  const price = lowestPrice(course);
  const Heading = headingLevel === 2 ? 'h2' : 'h3';

  return (
    <Card as="article" interactive className="flex h-full flex-col gap-lg">
      <div className="flex items-center justify-between gap-sm">
        <IconCircle>
          <ContentIcon name={course.icon} />
        </IconCircle>
        {course.startAnytime ? <Badge tone="highlight">{common('startAnytime')}</Badge> : null}
      </div>
      <div className="flex flex-1 flex-col gap-xs">
        {showCategory ? (
          <p className="text-overline text-primary uppercase">
            {t(`categories.${course.category}`)}
          </p>
        ) : null}
        <Heading className="text-h4 text-on-surface">{course.name}</Heading>
        <p className="line-clamp-2 text-body-sm text-on-surface-variant">
          {course.shortDescription}
        </p>
      </div>
      <div className="flex flex-col gap-md border-t border-outline pt-md">
        <div className="flex flex-wrap items-center justify-between gap-sm">
          <span className="inline-flex items-center gap-xs text-caption text-on-surface-variant">
            <Clock className="size-4 text-primary" strokeWidth={1.75} aria-hidden />
            {course.duration}
          </span>
          {showModes ? (
            <span className="flex gap-xs">
              {course.modes.map((mode) => (
                <Badge key={mode} tone="skill">
                  {common(`modes.${mode}`)}
                </Badge>
              ))}
            </span>
          ) : null}
        </div>
        {price ? (
          <p className="flex items-baseline justify-between gap-sm">
            <span className="text-caption text-on-surface-variant">{t('fee')}</span>
            <span className="text-h4 text-on-surface tabular-nums">
              {price.varies
                ? t('from', { price: formatRwf(price.amount) })
                : formatRwf(price.amount)}
            </span>
          </p>
        ) : null}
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
