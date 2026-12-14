import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { CoursesPreview } from '@/components/home/courses-preview';
import { Hero } from '@/components/home/hero';
import { InternshipTeaser } from '@/components/home/internship-teaser';
import { MarketplaceSteps } from '@/components/home/marketplace-steps';
import { Pillars } from '@/components/home/pillars';
import { ServicesPreview } from '@/components/home/services-preview';
import { StoriesPreview } from '@/components/home/stories-preview';
import { CtaBand } from '@/components/marketing/cta-band';
import { ButtonLink } from '@/components/ui/button';
import { getSiteContent, listCourses, listServices, listTestimonials } from '@/lib/data/content';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Home.meta');
  // The home page uses the full title, not the "%s | Up Skills Hub" template.
  return { title: { absolute: t('title') }, description: t('description') };
}

/** P1 Home (FR-HOME-01–09): the whole offer, top to bottom. */
export default async function HomePage() {
  const [t, content, allCourses, testimonials, services] = await Promise.all([
    getTranslations('Home.cta'),
    getSiteContent(),
    listCourses(),
    listTestimonials({ type: 'testimonial', featured: true }),
    listServices(),
  ]);

  return (
    <>
      <Hero hero={content.hero} achievements={content.achievements} />
      <Pillars intro={content.intro} />
      <CoursesPreview courses={allCourses.slice(0, 9)} total={allCourses.length} />
      <InternshipTeaser internship={content.internship} />
      <MarketplaceSteps />
      <StoriesPreview testimonials={testimonials} />
      <ServicesPreview services={services} />
      <CtaBand title={t('title')}>
        <ButtonLink href="/courses" surface="dark" className="px-2xl">
          {t('joinTraining')}
        </ButtonLink>
        <ButtonLink href="/talent" variant="accent" surface="dark" className="px-2xl">
          {t('hireTalent')}
        </ButtonLink>
      </CtaBand>
    </>
  );
}
