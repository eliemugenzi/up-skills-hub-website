import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { InternSpotlight } from '@/components/internship/intern-spotlight';
import { InternshipAbout } from '@/components/internship/internship-about';
import { InternshipBenefits } from '@/components/internship/internship-benefits';
import { InternshipHero } from '@/components/internship/internship-hero';
import { CtaBand } from '@/components/marketing/cta-band';
import { ButtonLink } from '@/components/ui/button';
import { getSiteContent, listTestimonials } from '@/lib/data/content';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Internship.meta');
  return { title: t('title'), description: t('description') };
}

/** P5 Internship Program (FR-INT-01, FR-INT-02). */
export default async function InternshipPage() {
  const [t, content, testimonials] = await Promise.all([
    getTranslations('Internship.cta'),
    getSiteContent(),
    listTestimonials({ type: 'internship' }),
  ]);
  const { internship } = content;

  return (
    <>
      <InternshipHero internship={internship} />
      <InternshipAbout internship={internship} />
      <InternshipBenefits benefits={internship.benefits} />
      <InternSpotlight testimonials={testimonials} />
      <CtaBand title={t('title')}>
        <ButtonLink href="/internship/apply" surface="dark" className="px-2xl">
          {t('apply')}
        </ButtonLink>
      </CtaBand>
    </>
  );
}
