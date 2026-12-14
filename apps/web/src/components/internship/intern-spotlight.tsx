import { type Testimonial } from '@up-skills-hub/shared';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { TestimonialCard } from '@/components/stories/testimonial-card';
import { Section, SectionHeader } from '@/components/ui/section';

/**
 * P5 intern spotlight: two intern experiences (featured first) with a link to
 * the rest on Success Stories. Hidden until the Admin publishes one.
 */
export async function InternSpotlight({ testimonials }: { testimonials: Testimonial[] }) {
  const t = await getTranslations('Internship.spotlight');
  if (!testimonials.length) return null;
  const shown = testimonials
    .toSorted((a, b) => Number(b.featured) - Number(a.featured))
    .slice(0, 2);
  return (
    <Section
      tone="alt"
      aria-labelledby="spotlight-title"
      containerClassName="flex flex-col gap-3xl"
    >
      <SectionHeader id="spotlight-title" overline={t('overline')} title={t('title')} />
      <ul className="grid grid-cols-1 gap-xl lg:grid-cols-2">
        {shown.map((testimonial) => (
          <li key={testimonial.id}>
            <TestimonialCard testimonial={testimonial} />
          </li>
        ))}
      </ul>
      {testimonials.length > shown.length ? (
        <Link
          href="/success-stories?tab=internships"
          className="inline-flex min-h-11 items-center gap-xs self-center rounded-sm text-label text-primary hover:text-primary-hover focus-ring"
        >
          {t('viewAll')}
          <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
        </Link>
      ) : null}
    </Section>
  );
}
