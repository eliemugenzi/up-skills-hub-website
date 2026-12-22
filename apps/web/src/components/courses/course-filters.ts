import { COURSE_CATEGORIES, type CourseCategory, type Program } from '@up-skills-hub/shared';
import { fromUrlValue, toUrlValue } from '@/lib/url-enum';
import { matchesQuery, nameRelevance, programKeywords } from './program-search';

/**
 * Programs page filters (FR-CRS-02). They live in the URL (`?category=ai-data&
 * q=react&sort=price-asc&page=2`) so results can be shared and the back
 * button works. Unknown values fall back to "all" (or page 1), never to an
 * error.
 */
export const COURSE_SORTS = ['featured', 'price-asc', 'price-desc'] as const;
export type CourseSort = (typeof COURSE_SORTS)[number];

export type CourseFilters = {
  category: CourseCategory | null;
  q: string;
  sort: CourseSort;
  /** 1-based page of results (`?page=2`); out-of-range pages are clamped when paginating. */
  page: number;
};

/** A 3-column grid of four rows on desktop (also even on two columns). */
export const PROGRAMS_PER_PAGE = 12;

export type CourseSearchParams = Record<string, string | string[] | undefined>;

/** Longest search text we act on; anything longer is cut, not rejected. */
const MAX_QUERY_LENGTH = 80;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function oneOf<T extends string>(options: readonly T[], value: string | undefined): T | null {
  return value && (options as readonly string[]).includes(value) ? (value as T) : null;
}

export function parseCourseFilters(params: CourseSearchParams): CourseFilters {
  return {
    category: fromUrlValue(COURSE_CATEGORIES, first(params.category)),
    q: (first(params.q) ?? '').trim().slice(0, MAX_QUERY_LENGTH),
    sort: oneOf(COURSE_SORTS, first(params.sort)) ?? 'featured',
    page: parsePage(first(params.page)),
  };
}

function parsePage(value: string | undefined): number {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

export type ProgramPage<T> = {
  items: T[];
  /** The page shown, clamped to 1…pageCount. */
  page: number;
  pageCount: number;
  /** 1-based positions of the first and last items shown (0 and 0 when empty). */
  start: number;
  end: number;
  total: number;
};

/** One page of results; a page past the end shows the last page. */
export function paginate<T>(items: T[], page: number, perPage = PROGRAMS_PER_PAGE): ProgramPage<T> {
  const pageCount = Math.max(1, Math.ceil(items.length / perPage));
  const current = Math.min(Math.max(1, page), pageCount);
  const offset = (current - 1) * perPage;
  const shown = items.slice(offset, offset + perPage);
  return {
    items: shown,
    page: current,
    pageCount,
    start: shown.length ? offset + 1 : 0,
    end: offset + shown.length,
    total: items.length,
  };
}

/**
 * How many programs each category tab would show with the current search,
 * plus `all`, so visitors can see where the matches are.
 */
export function categoryCounts(
  programs: Program[],
  filters: CourseFilters,
  categoryLabel: (category: CourseCategory) => string,
): Record<CourseCategory | 'all', number> {
  const matches = filterPrograms(programs, { ...filters, category: null }, categoryLabel);
  const counts = Object.fromEntries([
    ['all', matches.length],
    ...COURSE_CATEGORIES.map((category) => [category, 0]),
  ]) as Record<CourseCategory | 'all', number>;
  for (const program of matches) counts[program.category] += 1;
  return counts;
}

/** The Programs URL for the given filters, leaving defaults out (`/courses?category=ai-data&page=2`). */
export function coursesHref(filters: CourseFilters, page: number): string {
  const params = new URLSearchParams();
  if (filters.category) params.set('category', toUrlValue(filters.category));
  if (filters.q) params.set('q', filters.q);
  if (filters.sort !== 'featured') params.set('sort', filters.sort);
  if (page > 1) params.set('page', String(page));
  const query = params.toString();
  return query ? `/courses?${query}` : '/courses';
}

export function hasActiveFilters(filters: CourseFilters): boolean {
  return Boolean(filters.category || filters.q);
}

/**
 * The fee used by the fee sorts, monthly or paid once alike (the amount a
 * visitor sees first); null for the internship and unconfirmed fees.
 */
function sortFee(program: Program): number | null {
  return program.kind === 'TRAINING' ? program.fee : null;
}

/**
 * Filters by category and by the search words (see program-search.ts), then
 * sorts. "Featured" is the guide order, by program number (FR-CRS-03), with
 * name matches first while searching; fee
 * sorts use the fee, with programs that have none last.
 */
export function filterPrograms(
  programs: Program[],
  filters: CourseFilters,
  categoryLabel: (category: CourseCategory) => string,
): Program[] {
  const matches = programs.filter(
    (program) =>
      (!filters.category || program.category === filters.category) &&
      matchesQuery(programKeywords(program, categoryLabel(program.category)), filters.q),
  );
  if (filters.sort === 'featured') {
    // With a search, programs whose name matches come first; otherwise guide order.
    return matches.toSorted(
      (a, b) =>
        nameRelevance(a.name, filters.q) - nameRelevance(b.name, filters.q) || a.number - b.number,
    );
  }

  const direction = filters.sort === 'price-asc' ? 1 : -1;
  return matches.toSorted((a, b) => {
    const feeA = sortFee(a);
    const feeB = sortFee(b);
    if (feeA === null || feeB === null) {
      return feeA === feeB ? a.number - b.number : feeA === null ? 1 : -1;
    }
    return (feeA - feeB) * direction || a.number - b.number;
  });
}
