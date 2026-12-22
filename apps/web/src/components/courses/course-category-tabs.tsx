'use client';

import { COURSE_CATEGORIES, type CourseCategory } from '@up-skills-hub/shared';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/cn';
import { fromUrlValue, toUrlValue } from '@/lib/url-enum';
import { useCourseParams } from './use-course-params';

/**
 * Category tabs on the Programs page (FR-CRS-02, DESIGN.md §7 Tabs): underline
 * tabs that wrap onto more lines when space runs out. Each is a toggle button
 * that sets `?category=`; the selected one is blue and announced as pressed.
 * Each tab shows how many programs match the current search (a visual hint;
 * the results count is announced after choosing).
 */
export function CourseCategoryTabs({
  counts,
}: {
  counts?: Partial<Record<CourseCategory | 'all', number>>;
}) {
  const t = useTranslations('Courses.filters');
  const categories = useTranslations('CourseCard.categories');
  const { get, setParam } = useCourseParams();
  const selected = fromUrlValue(COURSE_CATEGORIES, get('category'));
  const known = selected !== null;
  const tabs = [
    { value: null, label: t('all'), count: counts?.all },
    ...COURSE_CATEGORIES.map((value) => ({
      value,
      label: categories(value),
      count: counts?.[value],
    })),
  ];

  return (
    <div
      role="group"
      aria-label={t('category')}
      className="flex flex-wrap items-center gap-x-xl border-b border-outline"
    >
      {tabs.map((tab) => {
        const pressed = tab.value === null ? !known : tab.value === selected;
        return (
          <button
            key={tab.value ?? 'all'}
            type="button"
            aria-pressed={pressed}
            onClick={() => setParam('category', tab.value && toUrlValue(tab.value))}
            className={cn(
              '-mb-px inline-flex min-h-11 items-center border-b-3 py-md text-label whitespace-nowrap transition-colors duration-120 ease-out focus-ring',
              pressed
                ? 'border-primary text-primary'
                : 'border-transparent text-on-surface-variant hover:text-on-surface',
            )}
          >
            {tab.label}
            {tab.count !== undefined ? (
              <span
                aria-hidden
                className={cn(
                  'ml-xs rounded-full px-xs text-caption tabular-nums',
                  pressed ? 'bg-primary text-on-primary' : 'bg-surface-alt text-on-surface-variant',
                )}
              >
                {tab.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
