'use client';

import { ChevronDown, MoreHorizontal } from 'lucide-react';
import {
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { cn } from '@/lib/cn';

export interface MenuItem {
  label: string;
  icon?: ReactNode;
  /** A link (opens in a new tab when `external`) or an action. */
  href?: string;
  external?: boolean;
  onSelect?: () => void;
  tone?: 'default' | 'danger';
  disabled?: boolean;
}

/**
 * A "More actions" button (⋯) that opens a short list of actions: Arrow
 * keys move between them, Escape or a click outside closes it, and focus goes
 * back to the button. Items are buttons or links, so they work without a mouse.
 * With `trigger` the button shows that text and a chevron instead of ⋯ (the
 * header's account menu); the text is then the button's name.
 */
export function Menu({
  label,
  items,
  disabled = false,
  trigger,
}: {
  /** The button's accessible name, e.g. "More actions for Frontend Development". */
  label: string;
  items: MenuItem[];
  disabled?: boolean;
  trigger?: string;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);

  const entries = () =>
    Array.from(
      list.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])') ?? [],
    );

  const close = useCallback((refocus = true) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    entries()[0]?.focus();
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) close(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open, close]);

  const onKeyDown = (event: KeyboardEvent) => {
    const all = entries();
    const index = all.indexOf(document.activeElement as HTMLElement);
    const go = (next: number) => {
      event.preventDefault();
      all[(next + all.length) % all.length]?.focus();
    };
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    } else if (event.key === 'ArrowDown') go(index + 1);
    else if (event.key === 'ArrowUp') go(index - 1);
    else if (event.key === 'Home') go(0);
    else if (event.key === 'End') go(all.length - 1);
    else if (event.key === 'Tab') close(false);
  };

  const itemClass = (tone: MenuItem['tone']) =>
    cn(
      'flex min-h-11 w-full items-center gap-sm px-md text-left text-body-sm transition-colors duration-120 ease-out focus-ring disabled:pointer-events-none disabled:opacity-40',
      tone === 'danger'
        ? 'text-error hover:bg-error-container'
        : 'text-on-surface hover:bg-surface-alt',
    );

  return (
    <div ref={root} className="relative" onKeyDown={open ? onKeyDown : undefined}>
      <button
        ref={button}
        type="button"
        aria-label={trigger ? undefined : label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        disabled={disabled}
        onClick={() => setOpen((value) => !value)}
        className={cn(
          'inline-flex items-center justify-center rounded-md transition-colors duration-120 ease-out focus-ring disabled:pointer-events-none disabled:opacity-40',
          trigger
            ? 'h-11 max-w-48 gap-xs px-sm text-label text-on-surface hover:bg-surface-alt hover:text-primary'
            : 'size-11 text-on-surface-variant hover:bg-surface-alt hover:text-on-surface',
        )}
      >
        {trigger ? (
          <>
            <span className="truncate">{trigger}</span>
            <ChevronDown
              className={cn(
                'size-4 shrink-0 motion-safe:transition-transform',
                open && 'rotate-180',
              )}
              strokeWidth={1.75}
              aria-hidden
            />
          </>
        ) : (
          <MoreHorizontal className="size-5" strokeWidth={1.75} aria-hidden />
        )}
      </button>
      {open ? (
        <ul
          ref={list}
          id={id}
          role="menu"
          aria-label={label}
          className="absolute right-0 top-full z-20 mt-xs min-w-56 overflow-hidden rounded-md border border-outline bg-surface py-xs shadow-overlay"
        >
          {items.map((item) => (
            <li key={item.label} role="none">
              {item.href ? (
                <a
                  role="menuitem"
                  href={item.href}
                  target={item.external ? '_blank' : undefined}
                  rel={item.external ? 'noopener' : undefined}
                  className={itemClass(item.tone)}
                  onClick={() => close(false)}
                >
                  {item.icon}
                  {item.label}
                </a>
              ) : (
                <button
                  role="menuitem"
                  type="button"
                  disabled={item.disabled}
                  className={itemClass(item.tone)}
                  onClick={() => {
                    close();
                    item.onSelect?.();
                  }}
                >
                  {item.icon}
                  {item.label}
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
