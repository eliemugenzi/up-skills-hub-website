import { COURSE_CATEGORIES, type Course, type CourseCategory } from '@up-skills-hub/shared';
import { ArrowRight, BookOpen } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { CourseCard } from '@/components/courses/course-card';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkTabs } from '@/components/ui/link-tabs';
import { Section, SectionHeader } from '@/components/ui/section';

/** How many program cards the home page shows (two rows of three on desktop). */
export const HOME_PROGRAM_LIMIT = 6;

/**
 * FR-HOME-03: "Programs" with underline category tabs (DESIGN.md §7 Tabs) and
 * up to six published programs. The active tab lives in `?category=` so the
 * section renders on the server and the filter can be shared.
 */
export async function CoursesPreview({
  courses,
  category,
}: {
  courses: Course[];
  category: CourseCategory | null;
}) {
  const [t, categories] = await Promise.all([
    getTranslations('Home.courses'),
    getTranslations('CourseCard.categories'),
  ]);
  const shown = (
    category ? courses.filter((course) => course.category === category) : courses
  ).slice(0, HOME_PROGRAM_LIMIT);

  const tabs = [
    { label: t('allCategories'), href: '/#courses', active: category === null },
    ...COURSE_CATEGORIES.map((key) => ({
      label: categories(key),
      href: `/?category=${key}#courses`,
      active: category === key,
    })),
  ];

  return (
    <Section
      id="courses"
      aria-labelledby="courses-title"
      className="scroll-mt-20"
      containerClassName="flex flex-col gap-2xl"
    >
      <SectionHeader id="courses-title" overline={t('overline')} title={t('title')} />
      <LinkTabs items={tabs} label={t('categoriesLabel')} />
      {shown.length ? (
        <ul className="grid grid-cols-1 gap-xl sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((course) => (
            <li key={course.slug}>
              <CourseCard course={course} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={<BookOpen strokeWidth={1.75} />}
          title={category ? t('emptyCategoryTitle') : t('emptyTitle')}
          description={t('emptyText')}
        />
      )}
      <Link
        href="/courses"
        className="inline-flex items-center gap-xs self-center rounded-sm text-label text-primary hover:text-primary-hover focus-ring"
      >
        {t('viewAll', { count: courses.length })}
        <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
      </Link>
    </Section>
  );
}
