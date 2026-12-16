import { type LeadershipTestimonial as LeadershipTestimonialData } from '@up-skills-hub/shared';
import { Quote } from 'lucide-react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Avatar } from '@/components/ui/avatar';

/**
 * FR-STR-02 (client feedback): the CEO's message, first on Success Stories.
 * A full-width dark card: the CEO's photo (or initials, never a stock face)
 * beside a large quote.
 */
export function LeadershipTestimonial({ testimonial }: { testimonial: LeadershipTestimonialData }) {
  const t = useTranslations('SuccessStories.leadership');

  return (
    <figure
      aria-labelledby="leadership-title"
      className="grid overflow-hidden rounded-xl bg-surface-inverse text-on-surface-inverse lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
    >
      <div className="relative flex min-h-56 items-center justify-center bg-secondary lg:min-h-full">
        {testimonial.photoUrl ? (
          <Image
            src={testimonial.photoUrl}
            alt={t('photoAlt', { name: testimonial.name })}
            fill
            sizes="(min-width: 1024px) 40vw, 100vw"
            className="object-cover object-top"
          />
        ) : (
          <Avatar
            name={testimonial.name}
            src={null}
            size="xl"
            className="border-4 border-accent-on-dark bg-surface text-secondary"
          />
        )}
      </div>
      <div className="flex flex-col gap-lg p-xl sm:p-2xl lg:p-3xl">
        <div className="flex items-center gap-sm">
          <Quote className="size-6 shrink-0 text-accent-on-dark" strokeWidth={1.75} aria-hidden />
          <h2 id="leadership-title" className="text-overline text-accent-on-dark uppercase">
            {t('overline')}
          </h2>
        </div>
        <blockquote className="text-h4 text-pretty sm:text-h3">“{testimonial.quote}”</blockquote>
        <figcaption className="flex flex-col gap-0.5 border-t border-on-surface-inverse/20 pt-md">
          <span className="text-h4">{testimonial.name}</span>
          <span className="text-body-sm text-on-surface-inverse/80">{testimonial.role}</span>
        </figcaption>
      </div>
    </figure>
  );
}
