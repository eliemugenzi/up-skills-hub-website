import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { CourseContent } from '@/components/courses/course-content';
import { CourseHero } from '@/components/courses/course-hero';
import { CourseModeProvider, CourseModeToggle } from '@/components/courses/course-mode';
import {
  CourseMobileBar,
  type CourseSummaryData,
  CourseSummaryCard,
  OutlineLink,
} from '@/components/courses/course-summary';
import { pickRelatedCourses } from '@/components/courses/related-courses';
import { RelatedCoursesSection } from '@/components/courses/related-courses-section';
import { Container } from '@/components/ui/section';
import { getCourse, getSiteContent, listCourses } from '@/lib/data/content';

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return (await listCourses()).map((course) => ({ slug: course.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const course = await getCourse((await params).slug);
  if (!course) return {};
  return { title: course.name, description: course.shortDescription };
}

/** P3 Course details (FR-CRD-01–04): decide on one course and apply. */
export default async function CourseDetailsPage({ params }: Props) {
  const { slug } = await params;
  const [course, courses, content, t] = await Promise.all([
    getCourse(slug),
    listCourses(),
    getSiteContent(),
    getTranslations('CourseDetails'),
  ]);
  if (!course) notFound();

  // Only what the client components need crosses to the browser.
  const summary: CourseSummaryData = {
    slug: course.slug,
    price: course.price,
    schedule: course.schedule,
    duration: course.duration,
    startAnytime: course.startAnytime,
    outlinePdfUrl: course.outlinePdfUrl,
  };

  return (
    <CourseModeProvider modes={course.modes}>
      <CourseHero course={course} />
      <section aria-label={t('detailsLabel')} className="bg-surface py-4xl lg:py-5xl">
        <Container className="grid grid-cols-1 items-start gap-3xl lg:grid-cols-12">
          <div className="lg:col-span-8">
            <CourseContent
              course={course}
              before={<CourseModeToggle className="sm:max-w-90 lg:hidden" />}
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
            <CourseSummaryCard course={summary} phone={content.contact.phone} />
          </aside>
        </Container>
      </section>
      <RelatedCoursesSection courses={pickRelatedCourses(course, courses)} />
      <CourseMobileBar course={summary} />
    </CourseModeProvider>
  );
}
