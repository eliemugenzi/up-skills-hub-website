'use client';

import { Bell, CircleAlert, CircleCheck, X } from 'lucide-react';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { cn } from '@/lib/cn';

/** success and info fade after a few seconds; errors stay until closed. */
type Tone = 'success' | 'info' | 'error';
type Toast = { id: number; tone: Tone; text: string };
type Show = (text: string, tone?: Tone) => void;

const ToastContext = createContext<Show | null>(null);

/** How long a success message stays; errors stay until closed. */
const SUCCESS_MS = 8000;

/**
 * A message that outlives the element that caused it: approving a request
 * removes its card from the list, but "Approved, login details emailed" must
 * still be read. Messages appear in one polite live region at the bottom of
 * the screen; successes fade after a few seconds, errors stay until closed.
 */
export function ToastProvider({
  closeLabel,
  children,
}: {
  closeLabel: string;
  children: ReactNode;
}) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(0);
  const dismiss = useCallback(
    (id: number) => setToasts((current) => current.filter((toast) => toast.id !== id)),
    [],
  );
  const show = useCallback<Show>((text, tone = 'success') => {
    next.current += 1;
    const id = next.current;
    // Newest last; keep the three most recent.
    setToasts((current) => [...current, { id, tone, text }].slice(-3));
  }, []);
  const value = useMemo(() => show, [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-lg bottom-lg z-50 flex flex-col items-center gap-sm sm:inset-x-auto sm:right-xl sm:items-end"
      >
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} closeLabel={closeLabel} onClose={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

const TONES = {
  success: { icon: CircleCheck, border: 'border-success', text: 'text-success' },
  info: { icon: Bell, border: 'border-primary', text: 'text-primary' },
  error: { icon: CircleAlert, border: 'border-error', text: 'text-error' },
} as const;

function ToastItem({
  toast,
  closeLabel,
  onClose,
}: {
  toast: Toast;
  closeLabel: string;
  onClose: (id: number) => void;
}) {
  useEffect(() => {
    if (toast.tone === 'error') return;
    const timer = setTimeout(() => onClose(toast.id), SUCCESS_MS);
    return () => clearTimeout(timer);
  }, [toast, onClose]);
  const Icon = TONES[toast.tone].icon;

  return (
    <div
      className={cn(
        'pointer-events-auto flex w-full max-w-auth items-start gap-md rounded-md border bg-surface p-md shadow-overlay',
        TONES[toast.tone].border,
      )}
    >
      <Icon
        className={cn('mt-0.5 size-5 shrink-0', TONES[toast.tone].text)}
        strokeWidth={1.75}
        aria-hidden
      />
      <p className="flex-1 text-body-sm text-on-surface">{toast.text}</p>
      <button
        type="button"
        onClick={() => onClose(toast.id)}
        className="-m-sm inline-flex size-11 shrink-0 items-center justify-center rounded-md text-on-surface-variant hover:bg-surface-alt focus-ring"
        aria-label={closeLabel}
      >
        <X className="size-4" strokeWidth={1.75} aria-hidden />
      </button>
    </div>
  );
}

/** Shows a message in the nearest ToastProvider. */
export function useToast(): Show {
  const show = useContext(ToastContext);
  if (!show) throw new Error('useToast needs a ToastProvider above it.');
  return show;
}
