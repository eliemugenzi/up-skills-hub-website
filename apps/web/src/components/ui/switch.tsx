import { type ComponentProps, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

/**
 * An on/off switch (WAI-ARIA `switch`) with its label and an optional
 * description to the left, the control to the right. The whole row is at
 * least 44px tall. Use it for settings that apply as a state ("Show my
 * profile"), and a Checkbox for answers in a form.
 */
export function Switch({
  id,
  label,
  description,
  checked,
  onCheckedChange,
  disabled,
  className,
  ...props
}: Omit<ComponentProps<'button'>, 'onChange' | 'role' | 'type'> & {
  id: string;
  label: ReactNode;
  description?: ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  const descriptionId = description ? `${id}-description` : undefined;
  return (
    <div className={cn('flex min-h-11 items-start justify-between gap-lg', className)}>
      <div className="flex min-w-0 flex-col gap-xs">
        <label htmlFor={id} className="cursor-pointer text-label-lg text-on-surface">
          {label}
        </label>
        {description ? (
          <p id={descriptionId} className="text-body-sm text-on-surface-variant">
            {description}
          </p>
        ) : null}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={descriptionId}
        disabled={disabled}
        onClick={() => onCheckedChange(!checked)}
        className={cn(
          'relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border-2 transition-colors duration-120 ease-out focus-ring disabled:cursor-not-allowed disabled:opacity-50',
          checked ? 'border-success bg-success' : 'border-outline-strong bg-surface-alt',
        )}
        {...props}
      >
        <span
          aria-hidden
          className={cn(
            'inline-block size-5 rounded-full bg-surface shadow-sm transition-transform duration-120 ease-out motion-reduce:transition-none',
            checked ? 'translate-x-5.5' : 'translate-x-0.5 bg-outline-strong',
          )}
        />
      </button>
    </div>
  );
}
