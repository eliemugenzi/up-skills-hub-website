import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { CoursesPreview } from '@/components/home/courses-preview';
import { parseHomeCategory } from '@/components/home/home-category';
import { Hero } from '@/components/home/hero';
import { InternshipTeaser } from '@/components/home/internship-teaser';
import { MarketplaceSteps } from '@/components/home/marketplace-steps';
import { Pillars } from '@/components/home/pillars';
import { ServicesPreview } from '@/components/home/services-preview';
import { StoriesPreview } from '@/components/home/stories-preview';
import { CtaBand } from '@/components/marketing/cta-band';
import { PartnerLogos } from '@/components/marketing/partner-logos';
import { ButtonLink } from '@/components/ui/button';
import {
  getSiteContent,
  listProgramsIfAvailable,
  listPartners,
  listServices,
  orNull,
  listTestimonials,
} from '@/lib/data/content';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Home.meta');
  // The home page uses the full title, not the "%s | Up Skills Hub" template.
  return { title: { absolute: t('title') }, description: t('description') };
}

/** P1 Home (FR-HOME-01–09): the whole offer, top to bottom (DESIGN.md §8 section order). */
export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const category = parseHomeCategory((await searchParams).category);
  const [t, content, programs, testimonials, services, partners] = await Promise.all([
    getTranslations('Home.cta'),
    getSiteContent(),
    // The rest of the home page still shows when the API is down.
    listProgramsIfAvailable(),
    listTestimonials({ type: 'TESTIMONIAL', featured: true }),
    orNull(listServices, 'Services'),
    orNull(listPartners, 'Partners'),
  ]);

  return (
    <>
      <Hero hero={content.hero} achievements={content.achievements} />
      <Pillars intro={content.intro} />
      {programs && <CoursesPreview programs={programs} category={category} />}
      <InternshipTeaser
        internship={content.internship}
        levels={programs?.find((program) => program.kind === 'INTERNSHIP')?.levels ?? []}
      />
      <MarketplaceSteps />
      <StoriesPreview testimonials={testimonials} />
      {services?.length ? <ServicesPreview services={services} /> : null}
      {partners?.length ? <PartnerLogos partners={partners} /> : null}
      <CtaBand title={t('title')}>
        <ButtonLink href="/courses" surface="dark" className="px-2xl">
          {t('joinTraining')}
        </ButtonLink>
        <ButtonLink href="/talent" variant="hire" surface="dark" className="px-2xl">
          {t('hireTalent')}
        </ButtonLink>
      </CtaBand>
    </>
  );
}
