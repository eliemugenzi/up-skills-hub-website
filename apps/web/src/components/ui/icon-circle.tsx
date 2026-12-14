import { cva, type VariantProps } from 'class-variance-authority';
import { type ComponentProps } from 'react';
import { cn } from '@/lib/cn';

/** DESIGN.md §5: icons sit in a circle of primary-container with a green icon. */
const iconCircleVariants = cva('inline-flex shrink-0 items-center justify-center rounded-full', {
  variants: {
    size: {
      sm: 'size-10 [&_svg]:size-5',
      md: 'size-12 [&_svg]:size-6',
      lg: 'size-16 [&_svg]:size-8',
    },
    tone: {
      soft: 'bg-primary-container text-primary',
      solid: 'bg-primary text-on-primary',
      dark: 'bg-primary-pressed text-on-surface-inverse',
      success: 'bg-success-container text-success',
    },
  },
  defaultVariants: { size: 'md', tone: 'soft' },
});

export function IconCircle({
  size,
  tone,
  className,
  ...props
}: ComponentProps<'span'> & VariantProps<typeof iconCircleVariants>) {
  return <span className={cn(iconCircleVariants({ size, tone }), className)} {...props} />;
}
