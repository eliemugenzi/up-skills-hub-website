import { cva, type VariantProps } from 'class-variance-authority';
import { type ComponentProps } from 'react';
import { cn } from '@/lib/cn';

/**
 * DESIGN.md section 7, Chips and badges. A badge always contains the status
 * word: colour is never the only signal.
 */
export const badgeVariants = cva(
  'inline-flex h-7 items-center rounded-full px-md text-caption whitespace-nowrap',
  {
    variants: {
      tone: {
        neutral: 'bg-surface-alt text-on-surface-variant',
        skill: 'bg-primary-container text-on-primary-container',
        info: 'bg-info-container text-info',
        success: 'bg-success-container text-success',
        warning: 'bg-warning-container text-warning',
        error: 'bg-error-container text-error',
        highlight: 'bg-accent-container text-on-accent-container',
        // "Start Anytime" and "Flexible intake" pills (DESIGN.md §3).
        growth: 'bg-secondary-container text-on-secondary-container',
      },
    },
    defaultVariants: { tone: 'neutral' },
  },
);

/** One of the badge's colour tones. */
export type BadgeTone = NonNullable<VariantProps<typeof badgeVariants>['tone']>;

export function Badge({
  className,
  tone,
  ...props
}: ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
