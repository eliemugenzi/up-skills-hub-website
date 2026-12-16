import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { CourseContent } from '@/components/courses/course-content';
import { CourseHero } from '@/components/courses/course-hero';
import {
  CourseMobileBar,
  type CourseSummaryData,
  CourseSummaryCard,
  OutlineLink,
} from '@/components/courses/course-summary';
import { pickRelatedCourses } from '@/components/courses/related-courses';
import { RelatedCoursesSection } from '@/components/courses/related-courses-section';
import { Container } from '@/components/ui/section';
import {
  getCourse,
  getEnrolmentInfo,
  getInternshipProgram,
  getSiteContent,
  listCourses,
} from '@/lib/data/content';

type Props = { params: Promise<{ slug: string }> };

/** One page per training program (1–41). The internship's page is /internship. */
export async function generateStaticParams() {
  return (await listCourses()).map((course) => ({ slug: course.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const course = await getCourse((await params).slug);
  if (!course) return {};
  return { title: course.name, description: course.shortDescription };
}

/** P3 Program details (FR-CRD-01–04, DESIGN.md §8): decide on one program and register. */
export default async function CourseDetailsPage({ params }: Props) {
  const { slug } = await params;
  const [course, courses, content, enrolment, t] = await Promise.all([
    getCourse(slug),
    listCourses(),
    getSiteContent(),
    getEnrolmentInfo(),
    getTranslations('CourseDetails'),
  ]);
  if (!course) {
    if (slug === (await getInternshipProgram()).slug) redirect('/internship');
    notFound();
  }

  const summary: CourseSummaryData = {
    slug: course.slug,
    monthlyFee: course.monthlyFee,
    duration: course.duration,
    startAnytime: course.startAnytime,
    outlinePdfUrl: course.outlinePdfUrl,
  };

  return (
    <>
      <CourseHero course={course} />
      <section aria-label={t('detailsLabel')} className="bg-surface py-4xl lg:py-5xl">
        <Container className="grid grid-cols-1 items-start gap-3xl lg:grid-cols-12">
          <div className="lg:col-span-8">
            <CourseContent
              course={course}
              afterRequirements={
                course.outlinePdfUrl ? (
                  <OutlineLink href={course.outlinePdfUrl} className="lg:hidden" />
                ) : null
              }
            />
          </div>
          <aside
            aria-label={t('summaryLabel')}
            className="hidden lg:sticky lg:top-24 lg:col-span-4 lg:block"
          >
            <CourseSummaryCard
              course={summary}
              registrationFee={enrolment.registrationFee}
              phone={content.contact.phone}
            />
          </aside>
        </Container>
      </section>
      <RelatedCoursesSection courses={pickRelatedCourses(course, courses)} />
      <CourseMobileBar course={summary} />
    </>
  );
}
