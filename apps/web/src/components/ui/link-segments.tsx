import Link from 'next/link';
import { cn } from '@/lib/cn';

/**
 * Segmented pills where each option is a link, so the choice lives in the
 * URL and the page renders on the server (e.g. All / Training / Internship).
 * Looks like SegmentedControl; the current option has aria-current.
 */
export function LinkSegments({
  label,
  items,
  className,
}: {
  label: string;
  items: { label: string; href: string; active: boolean }[];
  className?: string;
}) {
  return (
    <nav
      aria-label={label}
      className={cn('inline-flex rounded-md border border-outline bg-surface p-xs', className)}
    >
      <ul className="flex gap-xs">
        {items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              scroll={false}
              aria-current={item.active ? 'page' : undefined}
              className={cn(
                'inline-flex h-11 items-center rounded-sm px-lg text-label transition-colors duration-120 ease-out focus-ring',
                item.active
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant hover:bg-surface-alt hover:text-on-surface',
              )}
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
