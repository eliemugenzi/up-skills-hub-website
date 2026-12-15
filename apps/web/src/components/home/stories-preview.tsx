import { type Testimonial } from '@up-skills-hub/shared';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { HOME_TESTIMONIAL_LAYOUTS, TestimonialCard } from '@/components/stories/testimonial-card';
import { Section, SectionHeader } from '@/components/ui/section';

/**
 * FR-HOME-06: testimonials the Admin marked as featured, as square designed
 * testimonial cards (DESIGN.md §7). Shown as a grid rather than an
 * auto-advancing carousel, so every story is readable without motion; on
 * phones the cards stack.
 */
export async function StoriesPreview({ testimonials }: { testimonials: Testimonial[] }) {
  const t = await getTranslations('Home.stories');
  if (!testimonials.length) return null;
  return (
    <Section
      id="stories"
      aria-labelledby="stories-title"
      containerClassName="flex flex-col gap-3xl"
    >
      <SectionHeader id="stories-title" overline={t('overline')} title={t('title')} />
      <ul className="grid grid-cols-1 items-stretch gap-xl sm:grid-cols-2 lg:grid-cols-3">
        {testimonials.slice(0, 3).map((testimonial, index) => (
          <li key={testimonial.id}>
            <TestimonialCard
              testimonial={testimonial}
              layout={HOME_TESTIMONIAL_LAYOUTS[index % HOME_TESTIMONIAL_LAYOUTS.length]}
              boxed
            />
          </li>
        ))}
      </ul>
      <Link
        href="/success-stories"
        className="inline-flex items-center gap-xs self-center rounded-sm text-label text-primary hover:text-primary-hover focus-ring"
      >
        {t('viewAll')}
        <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
      </Link>
    </Section>
  );
}
