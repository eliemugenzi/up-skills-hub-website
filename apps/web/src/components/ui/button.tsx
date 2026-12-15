import { cva, type VariantProps } from 'class-variance-authority';
import Link from 'next/link';
import { type ComponentProps } from 'react';
import { cn } from '@/lib/cn';

/** DESIGN.md section 7, Buttons. Use one primary button per view. */
export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-sm rounded-md text-label whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-on-primary hover:bg-primary-hover active:bg-primary-pressed',
        // Forest green. Only "Hire Talent", "Hire Our Talent" and "Hire Now" (DESIGN.md §7).
        hire: 'bg-secondary text-on-secondary hover:bg-secondary-hover',
        // White with a blue border: "Download Course Outline", "View Profile".
        secondary:
          'border-[1.5px] border-primary bg-surface text-primary hover:bg-primary-container',
        ghost: 'text-primary hover:bg-primary-container',
        // Only inside confirmation dialogs.
        destructive: 'bg-error text-on-primary hover:opacity-90',
      },
      size: {
        default: 'h-12 px-xl',
        compact: 'h-11 px-lg',
      },
      fullWidth: { true: 'w-full' },
      /** Background the button sits on: sets a blue or light-teal focus ring (DESIGN.md §6). */
      surface: { light: 'focus-ring', dark: 'focus-ring-on-dark' },
    },
    compoundVariants: [
      // On the dark green surface the blue and green fills lack contrast with
      // the background, so filled buttons get a cream outline (DESIGN.md §7).
      {
        variant: ['primary', 'hire'],
        surface: 'dark',
        class: 'border-[1.5px] border-on-surface-inverse',
      },
    ],
    defaultVariants: { variant: 'primary', size: 'default', surface: 'light' },
  },
);

type ButtonVariantProps = VariantProps<typeof buttonVariants>;

export function Button({
  className,
  variant,
  size,
  fullWidth,
  surface,
  type = 'button',
  ...props
}: ComponentProps<'button'> & ButtonVariantProps) {
  return (
    <button
      type={type}
      className={cn(buttonVariants({ variant, size, fullWidth, surface }), className)}
      {...props}
    />
  );
}

/** A link styled as a button, for navigation actions such as "Explore Courses". */
export function ButtonLink({
  className,
  variant,
  size,
  fullWidth,
  surface,
  ...props
}: ComponentProps<typeof Link> & ButtonVariantProps) {
  return (
    <Link
      className={cn(buttonVariants({ variant, size, fullWidth, surface }), className)}
      {...props}
    />
  );
}
