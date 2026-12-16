import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { InternshipAreas } from '@/components/internship/internship-areas';
import { InternshipBenefits } from '@/components/internship/internship-benefits';
import { InternshipClosing } from '@/components/internship/internship-closing';
import { InternshipFees } from '@/components/internship/internship-fees';
import { InternshipHero } from '@/components/internship/internship-hero';
import { InternshipProcess } from '@/components/internship/internship-process';
import { getInternshipProgram, getSiteContent } from '@/lib/data/content';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Internship.meta');
  return { title: t('title'), description: t('description') };
}

/** P5 Academic Internship & Mentorship Program (FR-INT-01, FR-INT-02). */
export default async function InternshipPage() {
  const [{ internship }, program] = await Promise.all([getSiteContent(), getInternshipProgram()]);

  return (
    <>
      <InternshipHero internship={internship} />
      <InternshipFees internship={internship} levels={program.levels} />
      <InternshipProcess steps={internship.steps} />
      <InternshipBenefits benefits={internship.benefits} />
      <InternshipAreas areas={internship.areas} />
      <InternshipClosing journey={internship.journey} />
    </>
  );
}
