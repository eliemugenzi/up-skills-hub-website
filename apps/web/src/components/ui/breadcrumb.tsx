import Link from 'next/link';
import { cn } from '@/lib/cn';

/** "Home / Courses / Frontend Development". The last item is the current page. */
export function Breadcrumb({
  items,
  label,
  className,
}: {
  items: { label: string; href?: string }[];
  /** Accessible name of the navigation, e.g. "Breadcrumb". */
  label: string;
  className?: string;
}) {
  return (
    <nav aria-label={label} className={className}>
      <ol className="flex flex-wrap items-center gap-xs text-caption text-on-surface-variant">
        {items.map((item, index) => {
          const last = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`} className="flex items-center gap-xs">
              {item.href && !last ? (
                <Link href={item.href} className={cn('rounded-sm hover:text-primary focus-ring')}>
                  {item.label}
                </Link>
              ) : (
                <span
                  aria-current={last ? 'page' : undefined}
                  className={last ? 'text-on-surface' : undefined}
                >
                  {item.label}
                </span>
              )}
              {last ? null : <span aria-hidden>/</span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
