'use client';

import { type KeyboardEvent, useRef } from 'react';
import { cn } from '@/lib/cn';

export type SegmentedOption<T extends string> = { value: T; label: string };

/**
 * Two to four mutually exclusive options shown side by side, e.g. Online /
 * Onsite on the course page (DESIGN.md §7). It is a radio group: Tab moves
 * into the selected option (the first one while nothing is chosen) and the
 * arrow keys change the selection. `value` may be null when the person has to
 * make the choice themselves, e.g. the mode for each program on the form.
 */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
  invalid,
  describedBy,
}: {
  /** Accessible name of the group, e.g. "Study mode". */
  label: string;
  options: SegmentedOption<T>[];
  value: T | null;
  onChange: (value: T) => void;
  className?: string;
  /** Marks the group invalid and points to its error message. */
  invalid?: boolean;
  describedBy?: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = options.length - 1;
    const target = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowDown: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      ArrowUp: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    const option = options[target];
    if (!option) return;
    onChange(option.value);
    refs.current[target]?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-invalid={invalid ? true : undefined}
      aria-describedby={describedBy}
      className={cn(
        'grid auto-cols-fr grid-flow-col gap-xs rounded-md border bg-surface-alt p-xs',
        invalid ? 'border-error' : 'border-outline',
        className,
      )}
    >
      {options.map((option, index) => {
        const checked = option.value === value;
        const tabbable = checked || (value === null && index === 0);
        return (
          <button
            key={option.value}
            ref={(element) => {
              refs.current[index] = element;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={tabbable ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={cn(
              'h-11 rounded-sm px-md text-label transition-colors duration-120 ease-out focus-ring',
              checked
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant hover:bg-surface hover:text-on-surface',
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
