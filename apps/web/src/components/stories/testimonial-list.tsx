import { type Testimonial } from '@up-skills-hub/shared';
import { MessageSquareQuote } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@/lib/cn';
import { STORY_TESTIMONIAL_LAYOUTS, TestimonialCard } from './testimonial-card';
import { TestimonialQuoteCard } from './testimonial-quote-card';

/**
 * Card shapes down the grid, repeating every five stories. On three columns
 * a wide card plus a quote card fill one row, then a square graphic, a quote
 * card and another square graphic fill the next, so neighbouring cards never
 * look alike (client feedback).
 */
export const TESTIMONIAL_PATTERN = ['wide', 'quote', 'graphic', 'quote', 'graphic'] as const;
export type TestimonialShape = (typeof TESTIMONIAL_PATTERN)[number];

export function testimonialShape(index: number): TestimonialShape {
  return TESTIMONIAL_PATTERN[index % TESTIMONIAL_PATTERN.length]!;
}

/**
 * FR-STR-02, P9: testimonials in a 1 / 2 / 3 column grid (from 640px and
 * 1024px) mixing three card shapes; the square graphics also cycle through
 * the export's six layouts. Empty state when there are none.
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

  // Start the square graphics at the second layout: the first ('editorial')
  // is blue like the wide card above it.
  let graphics = 1;
  return (
    <ul className="grid grid-cols-1 gap-2xl sm:grid-cols-2 lg:grid-cols-3">
      {testimonials.map((testimonial, index) => {
        const shape = testimonialShape(index);
        return (
          <li
            key={testimonial.id}
            data-shape={shape}
            className={cn(shape === 'wide' && 'sm:col-span-2')}
          >
            {shape === 'graphic' ? (
              <TestimonialCard
                testimonial={testimonial}
                layout={STORY_TESTIMONIAL_LAYOUTS[graphics++ % STORY_TESTIMONIAL_LAYOUTS.length]}
              />
            ) : (
              <TestimonialQuoteCard testimonial={testimonial} variant={shape} />
            )}
          </li>
        );
      })}
    </ul>
  );
}
