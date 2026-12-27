import { type ComponentProps, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

/**
 * A radio option shown as a pill (DESIGN.md §7 Chips), for short answers such
 * as education level or "Where did you hear about us?". Group several inside
 * a <fieldset> with a <legend>. The visible pill is 36px, the tap area 44px.
 */
export function ChoiceChip({
  label,
  className,
  id,
  type = 'radio',
  ...props
}: Omit<ComponentProps<'input'>, 'type'> & {
  label: ReactNode;
  id: string;
  /** `checkbox` for chips where several can be picked. */
  type?: 'radio' | 'checkbox';
}) {
  return (
    <label
      htmlFor={id}
      className={cn(
        'relative inline-flex h-9 cursor-pointer items-center gap-xs rounded-full border border-outline bg-surface px-lg text-label text-on-surface transition-colors duration-120 ease-out hover:border-outline-strong',
        'after:absolute after:-inset-y-1 after:inset-x-0',
        'has-checked:border-primary has-checked:bg-primary-container has-checked:text-on-primary-container',
        'has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary',
        className,
      )}
    >
      <input
        id={id}
        type={type}
        className="relative z-10 size-4 shrink-0 accent-primary"
        {...props}
      />
      {label}
    </label>
  );
}
