import { type ComponentProps, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { controlClasses } from './field';

/**
 * 48px text input (DESIGN.md §6 Forms). `prefix`/`suffix` show fixed text or
 * an icon inside the field, e.g. "+250" before a phone number or "RWF" after
 * an amount.
 */
export function Input({
  className,
  prefix,
  suffix,
  ...props
}: Omit<ComponentProps<'input'>, 'prefix'> & { prefix?: ReactNode; suffix?: ReactNode }) {
  const input = (
    <input
      className={cn(
        controlClasses,
        'h-12',
        prefix ? 'pl-12' : null,
        suffix ? 'pr-14' : null,
        !prefix && !suffix && className,
      )}
      {...props}
    />
  );
  if (!prefix && !suffix) return input;
  return (
    <div className={cn('relative', className)}>
      {prefix ? (
        <span className="pointer-events-none absolute inset-y-0 left-0 flex w-12 items-center justify-center text-body-sm text-on-surface-variant [&_svg]:size-5">
          {prefix}
        </span>
      ) : null}
      {input}
      {suffix ? (
        <span className="pointer-events-none absolute inset-y-0 right-0 flex w-14 items-center justify-center text-label text-on-surface-variant">
          {suffix}
        </span>
      ) : null}
    </div>
  );
}

export function Textarea({ className, rows = 5, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea rows={rows} className={cn(controlClasses, 'min-h-32 py-md', className)} {...props} />
  );
}
