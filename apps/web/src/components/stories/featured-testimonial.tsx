import { type Testimonial } from '@up-skills-hub/shared';
import { Quote } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { Media } from '@/components/ui/media';

/**
 * FR-STR-02, P9: the featured story, large. Photo (or an initials panel when
 * there is none) on the left from 1024px,
 * a yellow quote mark, the full story, then name, course and current role.
 */
export function FeaturedTestimonial({ testimonial }: { testimonial: Testimonial }) {
  return (
    <article className="grid grid-cols-1 items-center gap-2xl rounded-xl border border-outline bg-surface-alt p-xl sm:p-2xl lg:grid-cols-12">
      {testimonial.photoUrl ? (
        <Media
          src={testimonial.photoUrl}
          alt={testimonial.name}
          ratio="1/1"
          sizes="(min-width: 1024px) 40vw, 100vw"
          className="rounded-lg lg:col-span-5"
        />
      ) : (
        // No photo (none supplied, or the graduate chose not to share one):
        // a brand panel with initials, never a stock face beside a real name.
        <div
          aria-hidden
          data-testid="featured-initials"
          className="flex aspect-video items-center justify-center rounded-lg bg-primary lg:col-span-5 lg:aspect-square"
        >
          <Avatar
            name={testimonial.name}
            src={null}
            size="xl"
            className="bg-surface text-primary"
          />
        </div>
      )}
      <figure className="flex flex-col gap-lg lg:col-span-7">
        <Quote className="size-10 fill-accent text-accent" strokeWidth={1.75} aria-hidden />
        <blockquote className="text-h4 text-pretty text-on-surface lg:text-h3">
          “{testimonial.quote}”
        </blockquote>
        <figcaption className="flex flex-col gap-xs border-t border-outline pt-md">
          <span className="text-h4 text-on-surface">{testimonial.name}</span>
          <span className="text-label text-primary">{testimonial.course}</span>
          {testimonial.currentRole ? (
            <span className="text-body-sm text-on-surface-variant">{testimonial.currentRole}</span>
          ) : null}
        </figcaption>
      </figure>
    </article>
  );
}
