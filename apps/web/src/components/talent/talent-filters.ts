import {
  COURSE_CATEGORIES,
  type CourseCategory,
  TALENT_SORTS,
  type TalentListQuery,
  TalentSort,
} from '@up-skills-hub/shared';
import { fromUrlValue } from '@/lib/url-enum';

/** Browse Talent's minimum-rating choices (M1). */
export const MIN_RATINGS = [4, 4.5] as const;

export type TalentSearchParams = Record<string, string | string[] | undefined>;

export interface TalentFilters {
  skills: string[];
  category: CourseCategory | null;
  minRating: number | null;
  q: string;
  sort: TalentSort;
  page: number;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const list = (value: string | string[] | undefined) =>
  value === undefined ? [] : Array.isArray(value) ? value : [value];
const first = (value: string | string[] | undefined) => list(value)[0];

/**
 * Reads M1's filters from the URL (`?skill=<id>&category=ai-data&rating=4
 * &sort=newest&q=react&page=2`), dropping anything invalid instead of failing.
 */
export function parseTalentFilters(params: TalentSearchParams): TalentFilters {
  const rating = Number(first(params.rating));
  const page = Number(first(params.page));
  return {
    skills: [...new Set(list(params.skill).filter((id) => UUID.test(id)))].slice(0, 10),
    category: fromUrlValue(COURSE_CATEGORIES, first(params.category)),
    minRating: (MIN_RATINGS as readonly number[]).includes(rating) ? rating : null,
    q: (first(params.q) ?? '').trim().slice(0, 100),
    sort: fromUrlValue(TALENT_SORTS, first(params.sort)) ?? TalentSort.TOP_RATED,
    page: Number.isInteger(page) && page > 1 ? Math.min(page, 10_000) : 1,
  };
}

/** The API query for these filters. */
export function toTalentQuery(filters: TalentFilters): TalentListQuery {
  return {
    ...(filters.skills.length ? { skill: filters.skills } : {}),
    ...(filters.category ? { category: filters.category } : {}),
    ...(filters.minRating ? { minRating: filters.minRating } : {}),
    ...(filters.q ? { q: filters.q } : {}),
    sort: filters.sort,
    page: filters.page,
  };
}

/** Whether any filter narrows the list (sorting and paging don't). */
export function hasTalentFilters(filters: TalentFilters): boolean {
  return Boolean(filters.skills.length || filters.category || filters.minRating || filters.q);
}
