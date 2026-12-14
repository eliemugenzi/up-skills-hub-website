import { type Course } from '@up-skills-hub/shared';
import { BookOpen, SearchX } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Section } from '@/components/ui/section';
import { CourseCard } from './course-card';
import { CourseFilterChips } from './course-filter-chips';
import { type CourseFilters, filterCourses, hasActiveFilters } from './course-filters';
import { CourseSortSelect } from './course-sort';

/**
 * P2 filter bar and course grid (FR-CRS-01–03). Results are filtered on the
 * server from the URL, so they are shareable and work without JavaScript.
 */
export async function CourseCatalog({
  courses,
  filters,
}: {
  courses: Course[];
  filters: CourseFilters;
}) {
  const t = await getTranslations('Courses');
  const results = filterCourses(courses, filters);
  const filtered = hasActiveFilters(filters);

  return (
    <Section aria-label={t('resultsLabel')} containerClassName="flex flex-col gap-2xl">
      <div className="flex flex-col gap-lg border-b border-outline pb-xl xl:flex-row xl:items-center xl:justify-between">
        <CourseFilterChips />
        <div className="flex shrink-0 items-center justify-between gap-lg">
          <p role="status" className="text-label text-on-surface-variant tabular-nums">
            {t('count', { count: results.length })}
          </p>
          <CourseSortSelect />
        </div>
      </div>

      {results.length ? (
        <ul className="grid grid-cols-1 items-stretch gap-xl sm:grid-cols-2 lg:grid-cols-3">
          {results.map((course) => (
            <li key={course.slug}>
              <CourseCard
                course={course}
                action="details"
                headingLevel={2}
                showCategory
                showModes
              />
            </li>
          ))}
        </ul>
      ) : filtered && courses.length ? (
        <EmptyState
          icon={<SearchX strokeWidth={1.75} />}
          title={t('empty.title')}
          description={t('empty.text')}
          action={
            <ButtonLink href="/courses" variant="secondary" scroll={false}>
              {t('empty.clear')}
            </ButtonLink>
          }
        />
      ) : (
        <EmptyState
          icon={<BookOpen strokeWidth={1.75} />}
          title={t('none.title')}
          description={t('none.text')}
        />
      )}
    </Section>
  );
}
