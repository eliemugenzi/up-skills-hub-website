import { CircleAlert, CircleCheck, Info } from 'lucide-react';
import { type ReactNode } from 'react';
import { cn } from '@/lib/cn';

const tones = {
  info: { box: 'bg-info-container text-info', Icon: Info },
  success: { box: 'bg-success-container text-success', Icon: CircleCheck },
  error: { box: 'bg-error-container text-error', Icon: CircleAlert },
} as const;

/** Inline message banner, e.g. a form error. Uses role="alert" for errors so screen readers announce it. */
export function Alert({
  tone = 'info',
  title,
  children,
  className,
}: {
  tone?: keyof typeof tones;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const { box, Icon } = tones[tone];
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn('flex items-start gap-md rounded-md p-lg', box, className)}
    >
      <Icon className="mt-0.5 size-5 shrink-0" strokeWidth={1.75} aria-hidden />
      <div className="flex flex-col gap-xs">
        {title ? <p className="text-label">{title}</p> : null}
        {children ? <div className="text-body-sm text-on-surface">{children}</div> : null}
      </div>
    </div>
  );
}
