import { type Course } from '@up-skills-hub/shared';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Section } from '@/components/ui/section';
import { CourseCard } from './course-card';

/** "Related courses" row under a course; hidden when there are none. */
export async function RelatedCoursesSection({ courses }: { courses: Course[] }) {
  if (!courses.length) return null;
  const t = await getTranslations('CourseDetails.related');
  return (
    <Section
      tone="alt"
      aria-labelledby="related-courses-title"
      className="border-t border-outline"
      containerClassName="flex flex-col gap-2xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-lg">
        <h2 id="related-courses-title" className="text-h2-mobile text-on-surface lg:text-h2">
          {t('title')}
        </h2>
        <Link
          href="/courses"
          className="inline-flex min-h-11 items-center gap-xs rounded-sm text-label text-primary hover:text-primary-hover focus-ring"
        >
          {t('viewAll')}
          <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
        </Link>
      </div>
      <ul className="grid grid-cols-1 items-stretch gap-xl sm:grid-cols-2 lg:grid-cols-3">
        {courses.map((course) => (
          <li key={course.slug}>
            <CourseCard course={course} action="details" showCategory />
          </li>
        ))}
      </ul>
    </Section>
  );
}
