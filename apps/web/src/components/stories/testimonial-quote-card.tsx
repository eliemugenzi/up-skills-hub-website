import { type Testimonial } from '@up-skills-hub/shared';
import { Quote } from 'lucide-react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Avatar } from '@/components/ui/avatar';
import { cn } from '@/lib/cn';

/**
 * FR-STR-02 (client feedback: "don't use the same design for all the
 * testimonials"): two card shapes mixed in with the square graphics.
 * - `quote`: a light card with the quote first and the person at the bottom.
 * - `wide`: spans two columns; the trainee's graphic (or their initials) on
 *   one side and a large quote on the other.
 */
export function TestimonialQuoteCard({
  testimonial,
  variant,
}: {
  testimonial: Testimonial;
  variant: 'quote' | 'wide';
}) {
  const t = useTranslations('SuccessStories.card');
  const person = (
    <div className="flex items-center gap-md">
      {/* The wide card already shows the initials large, unless it shows the graphic. */}
      {variant === 'quote' || testimonial.imageUrl ? (
        <Avatar
          name={testimonial.name}
          src={testimonial.photoUrl}
          className={variant === 'wide' ? 'bg-surface text-primary' : 'bg-primary text-on-primary'}
        />
      ) : null}
      <figcaption className="flex min-w-0 flex-col">
        <h3 className="text-h4">{testimonial.name}</h3>
        <span
          className={cn(
            'text-body-sm',
            variant === 'wide' ? 'text-on-primary/80' : 'text-on-surface-variant',
          )}
        >
          {testimonial.course}
        </span>
      </figcaption>
    </div>
  );

  if (variant === 'quote') {
    return (
      <figure className="flex h-full flex-col justify-between gap-xl rounded-xl border border-outline bg-surface-alt p-xl text-on-surface">
        <div className="flex flex-col gap-md">
          <Quote className="size-8 text-accent" strokeWidth={1.75} aria-hidden />
          <blockquote className="text-h4 text-pretty">“{testimonial.quote}”</blockquote>
        </div>
        <div className="flex flex-col gap-md">
          {testimonial.tag ? (
            <span className="w-fit rounded-full bg-primary-container px-sm py-0.5 text-caption text-on-primary-container">
              {testimonial.tag}
            </span>
          ) : null}
          {person}
        </div>
      </figure>
    );
  }

  return (
    <figure className="grid h-full overflow-hidden rounded-xl bg-primary text-on-primary sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <div className="relative flex min-h-48 items-center justify-center bg-primary-hover">
        {testimonial.imageUrl ? (
          <Image
            src={testimonial.imageUrl}
            alt={t('graphicAlt', { name: testimonial.name })}
            fill
            sizes="(min-width: 1024px) 26vw, (min-width: 640px) 40vw, 100vw"
            className="object-cover"
          />
        ) : (
          <Avatar
            name={testimonial.name}
            src={testimonial.photoUrl}
            size="xl"
            className="border-4 border-on-primary/30 bg-surface text-primary"
          />
        )}
      </div>
      <div className="flex flex-col justify-between gap-xl p-xl">
        <div className="flex flex-col gap-md">
          <span className="text-overline text-accent-on-dark uppercase">
            {testimonial.tag ?? t('traineeStory')}
          </span>
          <blockquote className="text-h4 text-pretty lg:text-h3">“{testimonial.quote}”</blockquote>
        </div>
        {person}
      </div>
    </figure>
  );
}
