import { type Testimonial } from '@up-skills-hub/shared';
import { Quote } from 'lucide-react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { type ReactNode } from 'react';
import { Avatar } from '@/components/ui/avatar';
import { cn } from '@/lib/cn';

/**
 * Layouts of the square testimonial graphic, taken from the Stitch exports.
 * - `panel-*`: Home (P1), a quote panel with the cohort chip.
 * - the other six: Success Stories (P9), cycled down the grid.
 */
export const HOME_TESTIMONIAL_LAYOUTS = ['panel-primary', 'panel-cream', 'panel-inverse'] as const;
export const STORY_TESTIMONIAL_LAYOUTS = [
  'editorial',
  'split',
  'overlay',
  'framed',
  'topbar',
  'frame',
] as const;
export type TestimonialLayout =
  (typeof HOME_TESTIMONIAL_LAYOUTS)[number] | (typeof STORY_TESTIMONIAL_LAYOUTS)[number];

// A scene photo (no faces) for the small thumbnails some layouts carry.
const SCENE_PHOTO = '/images/stock/training-space.jpg';

/**
 * DESIGN.md §7 Testimonial card (FR-STR-02): a square testimonial graphic,
 * then the name and program underneath.
 *
 * When the trainee's designed graphic (`imageUrl`) exists it fills the square
 * and the quote is shown under the name. Until then the square is rebuilt
 * from the export's layouts with the quote inside it. Where a layout shows a
 * person, it uses their own photo (`photoUrl`) or their initials, never a
 * stock face beside a real name.
 */
export function TestimonialCard({
  testimonial,
  layout = 'editorial',
  boxed = false,
}: {
  testimonial: Testimonial;
  layout?: TestimonialLayout;
  /** Home wraps each story in a white bordered card (P1 export). */
  boxed?: boolean;
}) {
  const t = useTranslations('SuccessStories.card');
  const hasGraphic = Boolean(testimonial.imageUrl);

  return (
    <figure
      className={cn(
        'flex h-full flex-col gap-md',
        boxed &&
          'rounded-lg border border-outline bg-surface p-md transition hover:border-outline-strong hover:shadow-card-hover',
      )}
    >
      {testimonial.imageUrl ? (
        <div className="relative aspect-square overflow-hidden rounded-xl border border-outline bg-surface-alt">
          <Image
            src={testimonial.imageUrl}
            alt={t('graphicAlt', { name: testimonial.name })}
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover"
          />
        </div>
      ) : (
        <TestimonialGraphic
          testimonial={testimonial}
          layout={layout}
          rounded={boxed ? 'md' : 'xl'}
        />
      )}
      <figcaption className={cn('flex flex-col gap-0.5 px-xs', boxed && 'pb-xs')}>
        <h3 className="text-h4 text-on-surface">{testimonial.name}</h3>
        <span className="text-body-sm text-on-surface-variant">{testimonial.course}</span>
        {hasGraphic ? (
          <blockquote className="mt-sm text-body-md text-pretty text-on-surface">
            {testimonial.quote}
          </blockquote>
        ) : null}
      </figcaption>
    </figure>
  );
}

function TestimonialGraphic({
  testimonial,
  layout,
  rounded,
}: {
  testimonial: Testimonial;
  layout: TestimonialLayout;
  rounded: 'md' | 'xl';
}) {
  const t = useTranslations('SuccessStories.card');
  const tag = testimonial.tag ?? testimonial.course;
  const quote = `“${testimonial.quote}”`;
  const frame = cn('aspect-square overflow-hidden', rounded === 'xl' ? 'rounded-xl' : 'rounded-md');

  switch (layout) {
    case 'panel-primary':
    case 'panel-cream':
    case 'panel-inverse': {
      const tone = {
        'panel-primary': {
          box: 'bg-primary text-on-primary',
          overline: 'text-primary-container',
          icon: 'text-accent-on-dark',
          rule: 'border-on-primary/20',
          avatar: 'border-on-primary bg-surface text-primary',
          chip: 'bg-on-primary/15 text-on-primary',
        },
        'panel-cream': {
          box: 'border border-outline bg-surface-alt text-on-surface',
          overline: 'text-accent',
          icon: 'text-primary',
          rule: 'border-outline',
          avatar: 'border-primary bg-primary-container text-primary',
          chip: 'bg-primary-container text-on-primary-container',
        },
        'panel-inverse': {
          box: 'bg-surface-inverse text-on-surface-inverse',
          overline: 'text-accent-on-dark',
          icon: 'text-accent-on-dark',
          rule: 'border-on-surface-inverse/20',
          avatar: 'border-accent-on-dark bg-surface text-secondary',
          chip: 'bg-on-surface-inverse/15 text-on-surface-inverse',
        },
      }[layout];
      return (
        <div className={cn(frame, 'flex flex-col justify-between p-xl', tone.box)}>
          <div className="flex items-center justify-between gap-sm">
            <span className={cn('text-overline uppercase', tone.overline)}>
              {t('graduateOverline')}
            </span>
            <Quote className={cn('size-6 shrink-0', tone.icon)} strokeWidth={1.75} aria-hidden />
          </div>
          <blockquote className="text-h4 text-balance lg:text-h3">{quote}</blockquote>
          <div className={cn('flex items-center justify-between gap-sm border-t pt-md', tone.rule)}>
            <Avatar
              name={testimonial.name}
              src={testimonial.photoUrl}
              className={cn('border-2', tone.avatar)}
            />
            {testimonial.cohort ? (
              <span className={cn('rounded-full px-sm py-xs text-caption', tone.chip)}>
                {testimonial.cohort}
              </span>
            ) : null}
          </div>
        </div>
      );
    }

    case 'split':
      return (
        <div className={cn(frame, 'flex flex-col border border-outline bg-surface-alt')}>
          <div className="relative h-[46%] overflow-hidden">
            <PersonPhoto testimonial={testimonial} tone="light" />
            <span className="absolute top-md left-md rounded-full bg-primary px-sm py-0.5 text-caption text-on-primary">
              {tag}
            </span>
          </div>
          <div className="flex h-[54%] flex-col justify-between bg-secondary p-lg text-on-secondary">
            <span className="h-1 w-8 rounded-full bg-accent-on-dark" />
            <blockquote className="text-body-md font-semibold text-pretty">{quote}</blockquote>
            <span className="text-caption text-on-secondary/75">{t('graduate')}</span>
          </div>
        </div>
      );

    case 'overlay':
      return (
        <div className={cn(frame, 'relative border border-outline bg-surface-inverse')}>
          {testimonial.photoUrl ? (
            <Image
              src={testimonial.photoUrl}
              alt=""
              fill
              sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
              className="object-cover object-top"
            />
          ) : (
            <Avatar
              name={testimonial.name}
              src={null}
              size="lg"
              className="absolute top-xl left-xl z-10 bg-surface text-secondary"
            />
          )}
          <div className="absolute inset-0 flex flex-col justify-end gap-sm bg-linear-to-t from-surface-inverse via-surface-inverse/70 to-transparent p-xl">
            <span className="text-overline text-accent-on-dark uppercase">{tag}</span>
            <blockquote className="text-h4 text-pretty text-on-surface-inverse">{quote}</blockquote>
          </div>
        </div>
      );

    case 'framed':
      return (
        <div
          className={cn(
            frame,
            'flex flex-col justify-between border border-outline bg-surface-inverse p-lg text-on-surface-inverse',
          )}
        >
          <div className="flex items-center gap-md">
            <Thumbnail className="size-16 rounded-lg" />
            <div className="flex flex-col gap-xs">
              <span className="w-fit rounded-sm bg-accent px-sm py-0.5 text-caption text-on-primary">
                {tag}
              </span>
              <span className="text-caption text-outline">{t('campus')}</span>
            </div>
          </div>
          <div className="flex flex-col gap-sm rounded-lg bg-surface p-lg text-on-surface">
            <Quote className="size-5 text-primary" strokeWidth={1.75} aria-hidden />
            <blockquote className="text-body-md font-semibold text-pretty">{quote}</blockquote>
          </div>
          <span className="text-caption text-accent-on-dark">{t('alumni')}</span>
        </div>
      );

    case 'topbar':
      return (
        <div className={cn(frame, 'flex flex-col border border-outline bg-surface')}>
          <div className="flex items-center justify-between gap-sm bg-primary px-lg py-md">
            <span className="text-label text-on-primary">{t('brand')}</span>
            <span className="text-caption text-accent-on-dark">{tag}</span>
          </div>
          <div className="flex flex-1 flex-col justify-between gap-md p-lg">
            <blockquote className="text-h4 text-pretty text-on-surface">{quote}</blockquote>
            <div className="flex items-center gap-md border-t border-outline pt-sm">
              <Thumbnail className="h-12 w-16 rounded-md" />
              <span className="text-caption text-accent">{t('practical')}</span>
            </div>
          </div>
        </div>
      );

    case 'frame':
      return (
        <div className={cn(frame, 'flex flex-col gap-md border border-outline bg-secondary p-lg')}>
          <div className="relative h-[46%] shrink-0 overflow-hidden rounded-lg">
            <PersonPhoto testimonial={testimonial} tone="cream" />
          </div>
          <div className="flex flex-1 flex-col justify-between rounded-lg bg-surface-alt p-md">
            <blockquote className="text-body-md font-semibold text-pretty text-on-surface">
              {quote}
            </blockquote>
            <div className="flex items-center justify-between gap-sm">
              <span className="text-caption font-semibold text-primary">{tag}</span>
              <span className="size-2 rounded-full bg-accent" />
            </div>
          </div>
        </div>
      );

    case 'editorial':
    default:
      return (
        <div
          className={cn(
            frame,
            'flex flex-col justify-between border border-outline bg-primary p-xl text-on-primary',
          )}
        >
          <div className="flex items-start justify-between gap-md">
            <span className="text-overline text-accent-on-dark uppercase">{t('brand')}</span>
            <Avatar
              name={testimonial.name}
              src={testimonial.photoUrl}
              size="lg"
              className="shrink-0 border-2 border-on-primary/30 bg-surface text-primary"
            />
          </div>
          <blockquote className="text-h4 text-pretty">{quote}</blockquote>
          <div className="flex items-center justify-between border-t border-on-primary/20 pt-sm">
            <span className="text-caption text-on-primary/80">{t('traineeStory')}</span>
            <span className="h-1 w-6 rounded-full bg-accent-on-dark" />
          </div>
        </div>
      );
  }
}

/** The person's own photo filling a slot, or their initials on a soft panel. */
function PersonPhoto({ testimonial, tone }: { testimonial: Testimonial; tone: 'light' | 'cream' }) {
  if (testimonial.photoUrl) {
    return (
      <Image
        src={testimonial.photoUrl}
        alt=""
        fill
        sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
        className="object-cover object-top"
      />
    );
  }
  return (
    <div
      data-testid="testimonial-initials"
      className={cn(
        'flex size-full items-center justify-center',
        tone === 'light' ? 'bg-primary-container' : 'bg-surface-alt',
      )}
    >
      <Avatar name={testimonial.name} src={null} size="lg" className="bg-primary text-on-primary" />
    </div>
  );
}

function Thumbnail({ className }: { className: string }): ReactNode {
  return (
    <span className={cn('relative shrink-0 overflow-hidden', className)}>
      <Image src={SCENE_PHOTO} alt="" fill sizes="64px" className="object-cover" />
    </span>
  );
}
