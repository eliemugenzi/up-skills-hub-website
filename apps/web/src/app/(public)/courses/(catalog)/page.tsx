import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { CourseAdviceBanner } from '@/components/courses/course-advice-banner';
import { CourseCatalog } from '@/components/courses/course-catalog';
import { type CourseSearchParams, parseCourseFilters } from '@/components/courses/course-filters';
import { CoursesHeader } from '@/components/courses/courses-header';
import { getEnrolmentInfo, listCourses } from '@/lib/data/content';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Courses.meta');
  return { title: t('title'), description: t('description') };
}

/** P2 Programs (FR-CRS-01–03): every published program, filtered from the URL. */
export default async function CoursesPage({
  searchParams,
}: {
  searchParams: Promise<CourseSearchParams>;
}) {
  const [params, courses, enrolment] = await Promise.all([
    searchParams,
    listCourses(),
    getEnrolmentInfo(),
  ]);
  return (
    <>
      <CoursesHeader count={courses.length} registrationFee={enrolment.registrationFee} />
      <CourseCatalog courses={courses} filters={parseCourseFilters(params)} />
      <CourseAdviceBanner />
    </>
  );
}
