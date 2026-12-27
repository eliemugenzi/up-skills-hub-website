import { type ComponentProps, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** Checkbox with its label to the right; the whole row is clickable and at least 44px tall. */
export function Checkbox({
  label,
  className,
  id,
  ...props
}: Omit<ComponentProps<'input'>, 'type'> & { label: ReactNode; id: string }) {
  return (
    <div className={cn('flex min-h-11 items-start gap-md py-xs', className)}>
      <input
        id={id}
        type="checkbox"
        className="mt-0.5 size-5 shrink-0 cursor-pointer rounded-sm accent-primary focus-ring"
        {...props}
      />
      <label htmlFor={id} className="cursor-pointer text-body-sm text-on-surface">
        {label}
      </label>
    </div>
  );
}

/** Radio button with its label to the right; group several in a <fieldset> with a <legend>. */
export function Radio({
  label,
  className,
  id,
  ...props
}: Omit<ComponentProps<'input'>, 'type'> & { label: ReactNode; id: string }) {
  return (
    <div className={cn('flex min-h-11 items-center gap-md', className)}>
      <input
        id={id}
        type="radio"
        className="size-5 shrink-0 cursor-pointer accent-primary focus-ring"
        {...props}
      />
      <label htmlFor={id} className="cursor-pointer text-body-sm text-on-surface">
        {label}
      </label>
    </div>
  );
}

/**
 * A radio option shown as a card (e.g. Online / Onsite). Group several inside
 * a <fieldset> with a <legend>. The card highlights when selected.
 */
export function RadioCard({
  label,
  description,
  className,
  id,
  ...props
}: Omit<ComponentProps<'input'>, 'type'> & {
  label: ReactNode;
  description?: ReactNode;
  id: string;
}) {
  return (
    <label
      htmlFor={id}
      className={cn(
        'flex min-h-12 cursor-pointer items-start gap-md rounded-md border border-outline bg-surface p-lg transition-colors duration-120 ease-out hover:border-outline-strong has-checked:border-primary has-checked:bg-primary-container has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary',
        className,
      )}
    >
      <input id={id} type="radio" className="mt-0.5 size-5 shrink-0 accent-primary" {...props} />
      <span className="flex flex-col gap-xs">
        <span className="text-label text-on-surface">{label}</span>
        {description ? (
          <span className="text-caption text-on-surface-variant">{description}</span>
        ) : null}
      </span>
    </label>
  );
}
