import Link from 'next/link';
import { cn } from '@/lib/cn';

/**
 * Underline tabs (DESIGN.md §6 Tabs) where each tab is a link, so the active
 * tab lives in the URL (e.g. ?tab=projects) and pages render on the server.
 */
export function LinkTabs({
  items,
  label,
  className,
}: {
  /** `count` adds a small number pill after the label, e.g. "Pending 2". */
  items: { label: string; href: string; active: boolean; count?: number }[];
  label: string;
  className?: string;
}) {
  return (
    <nav aria-label={label} className={cn('border-b border-outline', className)}>
      <ul className="-mb-px flex gap-xl overflow-x-auto">
        {items.map((item) => (
          <li key={item.href} className="shrink-0">
            <Link
              href={item.href}
              scroll={false}
              aria-current={item.active ? 'page' : undefined}
              className={cn(
                'inline-flex h-12 items-center border-b-3 text-label whitespace-nowrap transition-colors duration-120 ease-out focus-ring',
                item.active
                  ? 'border-primary text-primary'
                  : 'border-transparent text-on-surface-variant hover:text-on-surface',
              )}
            >
              {item.label}
              {item.count === undefined ? null : (
                <span
                  className={cn(
                    'ml-sm inline-flex h-6 min-w-6 items-center justify-center rounded-full border px-sm text-caption tabular-nums',
                    item.active
                      ? 'border-primary-container bg-primary-container text-on-primary-container'
                      : 'border-outline text-on-surface-variant',
                  )}
                >
                  {item.count}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
