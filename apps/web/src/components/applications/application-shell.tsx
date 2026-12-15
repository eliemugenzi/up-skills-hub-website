import { type ReactNode } from 'react';
import { cn } from '@/lib/cn';

/**
 * Page frame of the application forms (P4, P6): a white card centred on
 * surface-alt, 720px for single-card forms and 760px for multi-step ones.
 */
export function ApplicationShell({
  width = 'form',
  before,
  children,
}: {
  width?: 'form' | 'form-wide';
  /** Shown above the card, e.g. an info strip. */
  before?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="bg-surface-alt py-4xl lg:py-5xl">
      <div
        className={cn(
          'mx-auto flex w-full flex-col gap-3xl px-lg sm:px-xl',
          width === 'form' ? 'max-w-form' : 'max-w-form-wide',
        )}
      >
        {before}
        <div className="flex flex-col gap-2xl rounded-lg border border-outline bg-surface p-xl sm:p-2xl">
          {children}
        </div>
      </div>
    </div>
  );
}
