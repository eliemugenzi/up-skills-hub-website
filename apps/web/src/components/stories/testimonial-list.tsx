import { type Testimonial } from '@up-skills-hub/shared';
import { MessageSquareQuote } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { FeaturedTestimonial } from './featured-testimonial';
import { TestimonialCard } from './testimonial-card';

/**
 * FR-STR-02: one featured story large, the rest as testimonial cards in a
 * masonry-style column layout (1 column on phones, 2 from 640px, 3 from 1024px).
 */
export function TestimonialList({
  testimonials,
  empty,
}: {
  testimonials: Testimonial[];
  empty: { title: string; text: string };
}) {
  if (!testimonials.length) {
    return (
      <EmptyState
        icon={<MessageSquareQuote strokeWidth={1.75} aria-hidden />}
        title={empty.title}
        description={empty.text}
      />
    );
  }

  const featured = testimonials.find((t) => t.featured) ?? testimonials[0]!;
  const rest = testimonials.filter((t) => t.id !== featured.id);

  return (
    <div className="flex flex-col gap-4xl">
      <FeaturedTestimonial testimonial={featured} />
      {rest.length ? (
        <ul className="columns-1 gap-xl sm:columns-2 lg:columns-3">
          {rest.map((testimonial) => (
            <li key={testimonial.id} className="mb-xl break-inside-avoid">
              <TestimonialCard testimonial={testimonial} />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
