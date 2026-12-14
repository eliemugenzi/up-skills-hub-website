import {
  COURSE_CATEGORIES,
  COURSE_MODES,
  type Course,
  type CourseCategory,
  type CourseMode,
} from '@up-skills-hub/shared';
import { lowestPrice } from './course-price';

/**
 * Courses page filters (FR-CRS-02). They live in the URL (`?mode=online&
 * category=data&q=react&sort=price-asc`) so results can be shared and the back
 * button works. Unknown values fall back to "all", never to an error.
 */
export const COURSE_SORTS = ['featured', 'price-asc', 'price-desc'] as const;
export type CourseSort = (typeof COURSE_SORTS)[number];

export type CourseFilters = {
  mode: CourseMode | null;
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
    mode: oneOf(COURSE_MODES, first(params.mode)),
    category: oneOf(COURSE_CATEGORIES, first(params.category)),
    q: (first(params.q) ?? '').trim().slice(0, MAX_QUERY_LENGTH),
    sort: oneOf(COURSE_SORTS, first(params.sort)) ?? 'featured',
  };
}

export function hasActiveFilters(filters: CourseFilters): boolean {
  return Boolean(filters.mode || filters.category || filters.q);
}

/**
 * Filters by mode, category and course name, then sorts. "Featured" keeps the
 * Admin's order (FR-CRS-03); price sorts use each course's lowest fee, with
 * unpriced courses last and ties kept in the Admin's order.
 */
export function filterCourses(courses: Course[], filters: CourseFilters): Course[] {
  const query = filters.q.toLocaleLowerCase('en');
  const matches = courses.filter(
    (course) =>
      (!filters.mode || course.modes.includes(filters.mode)) &&
      (!filters.category || course.category === filters.category) &&
      (!query || course.name.toLocaleLowerCase('en').includes(query)),
  );
  if (filters.sort === 'featured') return matches;

  const direction = filters.sort === 'price-asc' ? 1 : -1;
  return matches.toSorted((a, b) => {
    const priceA = lowestPrice(a)?.amount;
    const priceB = lowestPrice(b)?.amount;
    if (priceA === undefined || priceB === undefined) {
      return priceA === priceB ? 0 : priceA === undefined ? 1 : -1;
    }
    return (priceA - priceB) * direction;
  });
}
