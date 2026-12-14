import { type Course } from '@up-skills-hub/shared';
import { ArrowRight, BookOpen } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { CourseCard } from '@/components/courses/course-card';
import { EmptyState } from '@/components/ui/empty-state';
import { Section, SectionHeader } from '@/components/ui/section';

/** FR-HOME-03: up to 9 published courses and a link to all of them. */
export async function CoursesPreview({ courses, total }: { courses: Course[]; total: number }) {
  const t = await getTranslations('Home.courses');
  return (
    <Section aria-labelledby="courses-title" containerClassName="flex flex-col gap-3xl">
      <SectionHeader id="courses-title" overline={t('overline')} title={t('title')} />
      {courses.length ? (
        <ul className="grid grid-cols-1 gap-xl sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => (
            <li key={course.slug}>
              <CourseCard course={course} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={<BookOpen strokeWidth={1.75} />}
          title={t('emptyTitle')}
          description={t('emptyText')}
        />
      )}
      <Link
        href="/courses"
        className="inline-flex items-center gap-xs self-center rounded-sm text-label text-primary hover:text-primary-hover focus-ring"
      >
        {t('viewAll', { count: total })}
        <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
      </Link>
    </Section>
  );
}
