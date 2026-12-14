import { type ComponentProps, type ReactNode } from 'react';
import { CircleAlert } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';

/**
 * Consent checkbox required on every form that collects personal data
 * (Rwanda Law N° 058/2021). Pass the form library's props for the input.
 */
export function ConsentField({
  id,
  label,
  error,
  ...props
}: Omit<ComponentProps<'input'>, 'type' | 'id'> & {
  id: string;
  label: ReactNode;
  error?: string;
}) {
  const errorId = `${id}-error`;
  return (
    <div className="flex flex-col gap-xs">
      <Checkbox
        id={id}
        label={label}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        aria-required
        {...props}
      />
      {error ? (
        <p id={errorId} className="flex items-start gap-xs text-caption text-error">
          <CircleAlert className="mt-px size-4 shrink-0" strokeWidth={1.75} aria-hidden />
          {error}
        </p>
      ) : null}
    </div>
  );
}
