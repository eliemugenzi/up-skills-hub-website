import { cn } from '@/lib/cn';

/**
 * What a trainer teaches, one tag per program or internship area, wrapping
 * onto as many lines as needed. Long names ("Accounting, Bookkeeping &
 * Taxation with QuickBooks (ABT)") stay readable in a table cell or a card.
 */
export function SubjectTags({
  labels,
  label,
  className,
}: {
  labels: string[];
  /** Accessible name for the list, e.g. "Teaches". */
  label: string;
  className?: string;
}) {
  return (
    <ul aria-label={label} className={cn('flex flex-wrap gap-xs', className)}>
      {labels.map((text) => (
        <li
          key={text}
          className="rounded-sm border border-outline bg-surface-alt px-sm py-xs text-caption text-on-surface"
        >
          {text}
        </li>
      ))}
    </ul>
  );
}
