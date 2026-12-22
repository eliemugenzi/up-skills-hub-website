'use client';

import { X } from 'lucide-react';
import { type ReactNode, useEffect, useId, useRef } from 'react';
import { cn } from '@/lib/cn';

const variants = {
  /** Centred dialog, 640px max (e.g. Request a Service). */
  center:
    'm-auto w-[calc(100%-2*var(--spacing-lg))] max-w-prose max-h-[calc(100dvh-2*var(--spacing-lg))] rounded-xl',
  /** Panel sliding in from the right (e.g. Apply for Task). */
  side: 'my-0 mr-0 ml-auto h-dvh max-h-dvh w-full max-w-form rounded-none sm:rounded-l-xl',
  /**
   * A file viewer floating over the page: 768px wide, the screen around it
   * still visible behind a light backdrop, so it feels part of the page.
   */
  viewer:
    'm-auto h-[calc(100dvh-2*var(--spacing-4xl))] max-h-none w-[calc(100%-2*var(--spacing-lg))] max-w-document rounded-xl backdrop:bg-surface-inverse/25',
  /** Full-screen sheet (e.g. the mobile menu). */
  full: 'm-0 h-dvh max-h-dvh w-full max-w-none rounded-none',
} as const;

/**
 * Modal dialog built on the native <dialog> element, which traps focus,
 * closes on Escape and returns focus to the trigger. Controlled with `open`
 * and `onClose`. Clicking the dimmed backdrop also closes it.
 */
export function Dialog({
  open,
  onClose,
  title,
  closeLabel,
  variant = 'center',
  children,
  footer,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  /** Accessible name of the close button, e.g. "Close". */
  closeLabel: string;
  variant?: keyof typeof variants;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className={cn(
        'bg-surface p-0 text-on-surface shadow-overlay backdrop:bg-surface-inverse/60',
        variants[variant],
        className,
      )}
    >
      <div className="flex h-full max-h-[inherit] flex-col">
        <div className="flex items-center justify-between gap-lg border-b border-outline px-xl py-lg">
          <h2 id={titleId} className="text-h4 text-on-surface">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="inline-flex size-11 items-center justify-center rounded-md text-on-surface-variant hover:bg-surface-alt focus-ring"
          >
            <X className="size-5" strokeWidth={1.75} aria-hidden />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-xl py-xl">{children}</div>
        {footer ? <div className="border-t border-outline px-xl py-lg">{footer}</div> : null}
      </div>
    </dialog>
  );
}
