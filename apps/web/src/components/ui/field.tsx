import { CircleAlert } from 'lucide-react';
import { type ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** Ids that tie an input to its helper and error text. */
export function fieldIds(id: string) {
  return { helper: `${id}-helper`, error: `${id}-error` };
}

/** Value for an input's aria-describedby, given which texts are shown. */
export function describedBy(id: string, { helper, error }: { helper?: unknown; error?: unknown }) {
  const ids = fieldIds(id);
  return (
    [helper ? ids.helper : null, error ? ids.error : null].filter(Boolean).join(' ') || undefined
  );
}

/**
 * DESIGN.md §6 Forms: label above the input (label style), helper text in
 * caption, errors in the error colour with an icon, required fields marked
 * with an asterisk. Pass the same `id` to the input inside.
 */
export function Field({
  id,
  label,
  required = false,
  optionalLabel,
  helper,
  error,
  children,
  className,
}: {
  id: string;
  label: ReactNode;
  required?: boolean;
  /** Shown after the label for optional fields, e.g. "(optional)". */
  optionalLabel?: string;
  helper?: ReactNode;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  const ids = fieldIds(id);
  return (
    <div className={cn('flex flex-col gap-xs', className)}>
      <label id={`${id}-label`} htmlFor={id} className="text-label text-on-surface">
        {label}
        {required ? (
          <span className="text-error" aria-hidden>
            {' '}
            *
          </span>
        ) : optionalLabel ? (
          <span className="font-normal text-on-surface-variant"> {optionalLabel}</span>
        ) : null}
      </label>
      {children}
      {helper ? (
        <p id={ids.helper} className="text-caption text-on-surface-variant">
          {helper}
        </p>
      ) : null}
      {error ? (
        <p id={ids.error} className="flex items-start gap-xs text-caption text-error">
          <CircleAlert className="mt-px size-4 shrink-0" strokeWidth={1.75} aria-hidden />
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Shared look of text inputs, selects and textareas. */
export const controlClasses =
  'w-full rounded-md border border-outline bg-surface px-lg text-body-md text-on-surface placeholder:text-on-surface-variant transition-colors duration-120 ease-out hover:border-outline-strong focus-visible:border-primary focus-ring aria-invalid:border-error disabled:cursor-not-allowed disabled:bg-surface-alt';

/** An error under a control that is not wrapped in Field (e.g. a segmented control). */
export function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p id={id} className="text-caption text-error">
      {message}
    </p>
  ) : null;
}
