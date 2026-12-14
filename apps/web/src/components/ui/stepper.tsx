import { Check } from 'lucide-react';
import { cn } from '@/lib/cn';

// Full class names so Tailwind can see them.
const columns = { 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-4' } as const;

/**
 * Progress stepper for multi-step forms (DESIGN.md §6 Forms: "Group long
 * forms into steps with a progress bar"). Done steps show a check, the
 * current step a filled green circle, later steps an outlined number.
 * Circles sit above their labels on small screens and beside them from 640px.
 */
export function Stepper({
  steps,
  current,
  label,
  doneLabel,
  className,
}: {
  steps: string[];
  /** Index of the current step, starting at 0. */
  current: number;
  /** Accessible name of the list, e.g. "Application progress". */
  label: string;
  /** Screen-reader suffix for finished steps, e.g. "completed". */
  doneLabel: string;
  className?: string;
}) {
  return (
    <ol
      aria-label={label}
      className={cn(
        'grid gap-md',
        columns[Math.min(Math.max(steps.length, 2), 4) as 2 | 3 | 4],
        className,
      )}
    >
      {steps.map((step, index) => {
        const state = index < current ? 'done' : index === current ? 'current' : 'upcoming';
        return (
          <li
            key={step}
            aria-current={state === 'current' ? 'step' : undefined}
            className="flex flex-col items-start gap-xs sm:flex-row sm:items-center sm:gap-sm"
          >
            <span
              aria-hidden
              className={cn(
                'inline-flex size-8 shrink-0 items-center justify-center rounded-full',
                state === 'done' && 'bg-primary-container text-primary',
                state === 'current' && 'bg-primary text-label text-on-primary',
                state === 'upcoming' &&
                  'border border-outline bg-surface-alt text-caption text-on-surface-variant',
              )}
            >
              {state === 'done' ? <Check className="size-4" strokeWidth={1.75} /> : index + 1}
            </span>
            <span
              className={cn(
                state === 'current' ? 'text-label text-on-surface' : 'text-caption',
                state === 'done' && 'text-primary',
                state === 'upcoming' && 'text-on-surface-variant',
              )}
            >
              <span className="sr-only">{index + 1}. </span>
              {step}
              {state === 'done' ? <span className="sr-only"> ({doneLabel})</span> : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
