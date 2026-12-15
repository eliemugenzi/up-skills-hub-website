import { type Testimonial } from '@up-skills-hub/shared';
import { MessageSquareQuote } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { STORY_TESTIMONIAL_LAYOUTS, TestimonialCard } from './testimonial-card';

/**
 * FR-STR-02, P9: testimonial cards (DESIGN.md §7), cycling the export's six
 * graphic layouts, in a 1 / 2 / 3 column grid
 * (from 640px and 1024px), with an empty state.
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

  return (
    <ul className="grid grid-cols-1 gap-2xl sm:grid-cols-2 lg:grid-cols-3">
      {testimonials.map((testimonial, index) => (
        <li key={testimonial.id}>
          <TestimonialCard
            testimonial={testimonial}
            layout={STORY_TESTIMONIAL_LAYOUTS[index % STORY_TESTIMONIAL_LAYOUTS.length]}
          />
        </li>
      ))}
    </ul>
  );
}
