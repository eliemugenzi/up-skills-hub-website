import { type ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** Shown when a list has nothing to display (no results, nothing published yet). */
export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center gap-md rounded-lg border border-dashed border-outline-strong bg-surface px-xl py-3xl text-center',
        className,
      )}
    >
      {icon ? (
        <span className="inline-flex size-12 items-center justify-center rounded-full bg-primary-container text-primary [&_svg]:size-6">
          {icon}
        </span>
      ) : null}
      <p className="text-h4 text-on-surface">{title}</p>
      {description ? (
        <p className="max-w-prose text-body-sm text-on-surface-variant">{description}</p>
      ) : null}
      {action}
    </div>
  );
}
