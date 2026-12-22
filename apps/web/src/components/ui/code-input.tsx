'use client';

import { type ComponentProps, useState } from 'react';
import { cn } from '@/lib/cn';

type InputProps = Omit<
  ComponentProps<'input'>,
  'value' | 'onChange' | 'type' | 'inputMode' | 'maxLength' | 'autoComplete' | 'children'
>;

/**
 * A one-time code as separate digit boxes (e.g. the 6-digit staff sign-in
 * code, FR-AUTH-09).
 *
 * It is one real input laid over the boxes, not one input per box, so that
 * pasting the whole code, the phone's "from Mail/Messages" suggestion
 * (autocomplete="one-time-code"), the numeric keypad and screen readers all
 * see a single labelled field. Only digits are kept. `onComplete` runs when
 * the last digit is entered, e.g. to submit the form.
 */
export function CodeInput({
  value,
  onChange,
  onComplete,
  length = 6,
  className,
  onFocus,
  onBlur,
  disabled,
  ...props
}: InputProps & {
  value: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
  length?: number;
}) {
  const [focused, setFocused] = useState(false);
  const invalid = props['aria-invalid'] === true || props['aria-invalid'] === 'true';
  const active = Math.min(value.length, length - 1);
  const half = Math.ceil(length / 2);

  return (
    <div className={cn('relative flex w-full items-center gap-sm', className)}>
      {Array.from({ length }, (_, index) => {
        const digit = value[index] ?? '';
        const isActive = focused && index === active;
        return (
          <div
            key={index}
            aria-hidden
            className={cn(
              'relative flex h-14 max-w-14 min-w-0 flex-1 items-center justify-center rounded-md border bg-surface text-h3 text-on-surface tabular-nums transition-colors duration-120 ease-out',
              digit ? 'border-outline-strong' : 'border-outline',
              invalid && 'border-error bg-error-container/40',
              isActive && 'border-primary outline-3 outline-offset-2 outline-primary',
              disabled && 'bg-surface-alt',
              // A slightly wider gap splits the code into two easy-to-read halves.
              index === half && 'ml-sm',
            )}
          >
            {digit}
            {isActive && !digit ? (
              <span className="h-6 w-0.5 rounded-full bg-primary motion-safe:animate-pulse" />
            ) : null}
          </div>
        );
      })}
      <input
        {...props}
        disabled={disabled}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern={`\\d{${length}}`}
        maxLength={length}
        value={value}
        onChange={(event) => {
          const next = event.target.value.replace(/\D/g, '').slice(0, length);
          onChange(next);
          if (next.length === length && next !== value) onComplete?.(next);
        }}
        onFocus={(event) => {
          setFocused(true);
          // Typing always continues at the end; Backspace removes the last digit.
          const end = event.target.value.length;
          event.target.setSelectionRange(end, end);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        onSelect={(event) => {
          const input = event.currentTarget;
          const end = input.value.length;
          if (input.selectionStart !== end) input.setSelectionRange(end, end);
        }}
        className="absolute inset-0 h-full w-full cursor-text bg-transparent text-body-md text-transparent caret-transparent outline-none selection:bg-transparent disabled:cursor-not-allowed"
      />
    </div>
  );
}
