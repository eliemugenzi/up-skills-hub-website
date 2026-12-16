import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/cn';

/**
 * Page numbers to show: all of them up to 7 pages, otherwise the first, the
 * last and the pages around the current one, with gaps as `null`
 * (1 … 4 5 6 … 12).
 */
export function pageItems(page: number, pageCount: number): (number | null)[] {
  if (pageCount <= 7) return Array.from({ length: pageCount }, (_, i) => i + 1);
  const around = [page - 1, page, page + 1].filter((p) => p > 1 && p < pageCount);
  const items: (number | null)[] = [1];
  if (around[0]! > 2) items.push(null);
  items.push(...around);
  if (around.at(-1)! < pageCount - 1) items.push(null);
  items.push(pageCount);
  return items;
}

const control =
  'inline-flex min-h-11 min-w-11 items-center justify-center gap-xs rounded-md border px-md text-label transition-colors duration-120 ease-out focus-ring';

/**
 * Pagination (DESIGN.md §6): links, so every page has its own URL and works
 * without JavaScript. Previous / Next always; page numbers from 640px, and
 * "Page 2 of 4" below that. Renders nothing for a single page.
 */
export function Pagination({
  page,
  pageCount,
  hrefFor,
  labels,
  className,
}: {
  page: number;
  pageCount: number;
  hrefFor: (page: number) => string;
  labels: {
    nav: string;
    previous: string;
    next: string;
    page: (page: number) => string;
    pageOf: (page: number, count: number) => string;
  };
  className?: string;
}) {
  if (pageCount <= 1) return null;

  const step = (target: number, label: string, icon: 'prev' | 'next') => {
    const content = (
      <>
        {icon === 'prev' ? <ChevronLeft className="size-4" strokeWidth={1.75} aria-hidden /> : null}
        {label}
        {icon === 'next' ? (
          <ChevronRight className="size-4" strokeWidth={1.75} aria-hidden />
        ) : null}
      </>
    );
    const disabled = target < 1 || target > pageCount;
    return disabled ? (
      <span
        aria-disabled="true"
        className={cn(control, 'cursor-not-allowed border-outline text-on-surface-variant/60')}
      >
        {content}
      </span>
    ) : (
      <Link
        href={hrefFor(target)}
        rel={icon === 'prev' ? 'prev' : 'next'}
        className={cn(
          control,
          'border-outline bg-surface text-on-surface hover:border-primary hover:text-primary',
        )}
      >
        {content}
      </Link>
    );
  };

  return (
    <nav
      aria-label={labels.nav}
      className={cn('flex items-center justify-between gap-md', className)}
    >
      {step(page - 1, labels.previous, 'prev')}
      <p className="text-label text-on-surface-variant tabular-nums sm:hidden">
        {labels.pageOf(page, pageCount)}
      </p>
      <ul className="hidden items-center gap-xs sm:flex">
        {pageItems(page, pageCount).map((item, index) =>
          item === null ? (
            <li key={`gap-${index}`} aria-hidden className="px-xs text-on-surface-variant">
              …
            </li>
          ) : (
            <li key={item}>
              <Link
                href={hrefFor(item)}
                aria-label={labels.page(item)}
                aria-current={item === page ? 'page' : undefined}
                className={cn(
                  control,
                  'tabular-nums',
                  item === page
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-transparent text-on-surface hover:border-outline hover:text-primary',
                )}
              >
                {item}
              </Link>
            </li>
          ),
        )}
      </ul>
      {step(page + 1, labels.next, 'next')}
    </nav>
  );
}
