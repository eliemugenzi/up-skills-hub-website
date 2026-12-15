import { COURSE_CATEGORIES, type Course, type CourseCategory } from '@up-skills-hub/shared';

/**
 * Programs page filters (FR-CRS-02). They live in the URL (`?category=ai-data&
 * q=react&sort=price-asc`) so results can be shared and the back button
 * works. Unknown values fall back to "all", never to an error.
 */
export const COURSE_SORTS = ['featured', 'price-asc', 'price-desc'] as const;
export type CourseSort = (typeof COURSE_SORTS)[number];

export type CourseFilters = {
  category: CourseCategory | null;
  q: string;
  sort: CourseSort;
};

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
    category: oneOf(COURSE_CATEGORIES, first(params.category)),
    q: (first(params.q) ?? '').trim().slice(0, MAX_QUERY_LENGTH),
    sort: oneOf(COURSE_SORTS, first(params.sort)) ?? 'featured',
  };
}

export function hasActiveFilters(filters: CourseFilters): boolean {
  return Boolean(filters.category || filters.q);
}

/**
 * Filters by category and by text in the program's name or description, then
 * sorts. "Featured" keeps the Admin's order (FR-CRS-03); fee sorts use the
 * monthly fee, with programs whose fee is on request last.
 */
export function filterCourses(courses: Course[], filters: CourseFilters): Course[] {
  const query = filters.q.toLocaleLowerCase('en');
  const matches = courses.filter(
    (course) =>
      (!filters.category || course.category === filters.category) &&
      (!query ||
        `${course.name} ${course.shortDescription}`.toLocaleLowerCase('en').includes(query)),
  );
  if (filters.sort === 'featured') return matches;

  const direction = filters.sort === 'price-asc' ? 1 : -1;
  return matches.toSorted((a, b) => {
    if (a.monthlyFee === null || b.monthlyFee === null) {
      return a.monthlyFee === b.monthlyFee ? 0 : a.monthlyFee === null ? 1 : -1;
    }
    return (a.monthlyFee - b.monthlyFee) * direction;
  });
}
