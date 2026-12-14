import { type Testimonial } from '@up-skills-hub/shared';
import { Quote } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { Card } from '@/components/ui/card';

/** DESIGN.md §6 Testimonial card: yellow quote mark, quote, circular photo, name and course. */
export function TestimonialCard({ testimonial }: { testimonial: Testimonial }) {
  return (
    <Card as="article" className="flex h-full flex-col justify-between gap-xl">
      <figure className="flex flex-col gap-sm">
        <Quote className="size-8 fill-accent text-accent" strokeWidth={1.75} aria-hidden />
        <blockquote className="text-body-lg text-pretty text-on-surface">
          “{testimonial.quote}”
        </blockquote>
      </figure>
      <div className="flex items-center gap-md border-t border-outline pt-md">
        <Avatar name={testimonial.name} src={testimonial.photoUrl} />
        <div className="flex flex-col">
          <p className="text-label text-on-surface">{testimonial.name}</p>
          <p className="text-body-sm text-on-surface-variant">{testimonial.course}</p>
          {testimonial.currentRole ? (
            <p className="text-caption text-on-surface-variant">{testimonial.currentRole}</p>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
