import { type ComponentProps, type ElementType, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

const tones = {
  default: 'bg-surface text-on-surface',
  alt: 'bg-surface-alt text-on-surface',
  inverse: 'bg-surface-inverse text-on-surface-inverse',
} as const;

/** Centred page-width wrapper: 1200px max, 16px side padding on mobile, 24px from 640px. */
export function Container({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div className={cn('mx-auto w-full max-w-content px-lg sm:px-xl', className)} {...props} />
  );
}

/**
 * A public page section (DESIGN.md §4): 64px vertical padding on mobile, 96px
 * on desktop. Alternate `default` and `alt` tones down the page; `inverse` is
 * for the dark call-to-action band.
 */
export function Section({
  tone = 'default',
  as: Tag = 'section',
  className,
  containerClassName,
  children,
  ...props
}: {
  tone?: keyof typeof tones;
  as?: ElementType;
  containerClassName?: string;
  children: ReactNode;
} & Omit<ComponentProps<'section'>, 'children'>) {
  return (
    <Tag className={cn('py-4xl lg:py-5xl', tones[tone], className)} {...props}>
      <Container className={containerClassName}>{children}</Container>
    </Tag>
  );
}

/**
 * The section header pattern from DESIGN.md §3: overline → title → intro
 * (max 640px). Use `level={1}` for the page title.
 */
export function SectionHeader({
  overline,
  title,
  intro,
  level = 2,
  align = 'start',
  tone = 'default',
  id,
  className,
}: {
  overline?: ReactNode;
  title: ReactNode;
  intro?: ReactNode;
  level?: 1 | 2;
  align?: 'start' | 'center';
  tone?: 'default' | 'inverse';
  id?: string;
  className?: string;
}) {
  const Heading = level === 1 ? 'h1' : 'h2';
  return (
    <div
      className={cn(
        'flex max-w-prose flex-col gap-sm',
        align === 'center' && 'mx-auto items-center text-center',
        className,
      )}
    >
      {overline ? (
        <p
          className={cn(
            'text-overline uppercase',
            tone === 'inverse' ? 'text-accent-on-dark' : 'text-accent',
          )}
        >
          {overline}
        </p>
      ) : null}
      <Heading
        id={id}
        className={cn(
          'text-balance',
          level === 1 ? 'text-h1-mobile lg:text-h1' : 'text-h2-mobile lg:text-h2',
          tone === 'inverse' ? 'text-on-surface-inverse' : 'text-on-surface',
        )}
      >
        {title}
      </Heading>
      {intro ? (
        <p
          className={cn(
            'text-body-lg text-pretty',
            tone === 'inverse' ? 'text-outline' : 'text-on-surface-variant',
          )}
        >
          {intro}
        </p>
      ) : null}
    </div>
  );
}
