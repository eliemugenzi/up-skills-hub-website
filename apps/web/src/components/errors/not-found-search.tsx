'use client';

import { ArrowRight, BookOpen, Briefcase, GraduationCap, Search, Users } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useMemo, useState } from 'react';
import { matchesQuery, nameRelevance } from '@/components/courses/program-search';
import { cn } from '@/lib/cn';

export type DestinationKind = 'PROGRAM' | 'INTERNSHIP' | 'MARKETPLACE' | 'PAGE';

/** Somewhere the 404 search can send people; built on the server from real data. */
export type Destination = {
  href: string;
  title: string;
  detail: string;
  kind: DestinationKind;
  /** Normalised text it is found by (see programKeywords). */
  keywords: string;
};

/** How many results the box shows; the count says how many matched in all. */
export const SHOWN_RESULTS = 3;

const KIND_STYLE: Record<DestinationKind, { icon: typeof BookOpen; tile: string; text: string }> = {
  PROGRAM: { icon: BookOpen, tile: 'bg-primary-container text-primary', text: 'text-primary' },
  INTERNSHIP: { icon: GraduationCap, tile: 'bg-accent-container text-accent', text: 'text-accent' },
  MARKETPLACE: { icon: Users, tile: 'bg-success-container text-success', text: 'text-success' },
  PAGE: {
    icon: Briefcase,
    tile: 'bg-surface-alt text-on-surface-variant',
    text: 'text-on-surface-variant',
  },
};

/**
 * S5 404 search: "Search programs, internships or talent". Filters the
 * destinations as the visitor types and shows the best three; Enter opens
 * the first result, or the Programs page searched for the words when
 * nothing matched.
 */
export function NotFoundSearch({ destinations }: { destinations: Destination[] }) {
  const t = useTranslations('NotFound.search');
  const router = useRouter();
  const [query, setQuery] = useState('');
  const resultsId = useId();
  const trimmed = query.trim();

  const matches = useMemo(() => {
    if (!trimmed) return [];
    return destinations
      .filter((destination) => matchesQuery(destination.keywords, trimmed))
      .map((destination, index) => ({
        destination,
        index,
        rank: nameRelevance(destination.title, trimmed),
      }))
      .sort((a, b) => a.rank - b.rank || a.index - b.index)
      .map(({ destination }) => destination);
  }, [destinations, trimmed]);

  const allProgramsHref = `/courses?q=${encodeURIComponent(trimmed)}`;

  return (
    <form
      role="search"
      className="relative w-full max-w-prose text-left"
      onSubmit={(event) => {
        event.preventDefault();
        if (!trimmed) return;
        router.push(matches[0]?.href ?? allProgramsHref);
      }}
    >
      <label htmlFor="not-found-search" className="sr-only">
        {t('label')}
      </label>
      <div className="relative flex items-center">
        <Search
          className="pointer-events-none absolute left-lg size-5 text-on-surface-variant"
          strokeWidth={1.75}
          aria-hidden
        />
        <input
          id="not-found-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('label')}
          aria-describedby={trimmed ? resultsId : undefined}
          autoComplete="off"
          className={cn(
            'h-14 w-full rounded-xl border border-outline-strong bg-surface pl-14 text-body-md text-on-surface shadow-card-hover placeholder:text-on-surface-variant focus-ring',
            trimmed ? 'pr-32' : 'pr-lg',
          )}
        />
        {trimmed && (
          <span
            aria-hidden
            className="absolute right-md rounded-sm border border-outline bg-surface-alt px-sm py-xs text-caption text-on-surface-variant"
          >
            {t('matches', { count: matches.length })}
          </span>
        )}
      </div>

      <p id={resultsId} className="sr-only" aria-live="polite">
        {trimmed ? t('matches', { count: matches.length }) : ''}
      </p>

      {trimmed && (
        <div className="mt-xs overflow-hidden rounded-xl border border-outline bg-surface shadow-overlay">
          {matches.length ? (
            <ul className="divide-y divide-outline">
              {matches.slice(0, SHOWN_RESULTS).map((destination) => {
                const style = KIND_STYLE[destination.kind];
                const Icon = style.icon;
                return (
                  <li key={destination.href}>
                    <Link
                      href={destination.href}
                      className="flex items-center justify-between gap-md px-lg py-md hover:bg-primary-container/35 focus-ring"
                    >
                      <span className="flex min-w-0 items-center gap-md">
                        <span
                          className={cn(
                            'flex size-9 shrink-0 items-center justify-center rounded-md',
                            style.tile,
                          )}
                        >
                          <Icon className="size-4" strokeWidth={1.75} aria-hidden />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-label text-on-surface">
                            {destination.title}
                          </span>
                          <span className="block truncate text-caption text-on-surface-variant">
                            {destination.detail}
                          </span>
                        </span>
                      </span>
                      <span
                        className={cn(
                          'hidden shrink-0 items-center gap-xs text-caption sm:inline-flex',
                          style.text,
                        )}
                      >
                        {t(`kind.${destination.kind}`)}
                        <ArrowRight className="size-3.5" strokeWidth={1.75} aria-hidden />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-lg py-md text-body-sm text-on-surface-variant">
              {t('none')}{' '}
              <Link
                href={allProgramsHref}
                className="rounded-sm text-label text-primary underline underline-offset-4 focus-ring"
              >
                {t('allPrograms')}
              </Link>
            </p>
          )}
        </div>
      )}
    </form>
  );
}
