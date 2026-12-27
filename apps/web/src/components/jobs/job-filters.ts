import { JobBudget, JobDeadline, type JobListQuery, JobSort } from '@up-skills-hub/shared';
import { fromUrlValue } from '@/lib/url-enum';

export const JOB_BUDGETS = Object.values(JobBudget);
export const JOB_DEADLINES = Object.values(JobDeadline);
export const JOB_SORTS = Object.values(JobSort);

export type JobSearchParams = Record<string, string | string[] | undefined>;

export interface JobFilters {
  skills: string[];
  budget: JobBudget | null;
  deadline: JobDeadline | null;
  q: string;
  sort: JobSort;
  page: number;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const list = (value: string | string[] | undefined) =>
  value === undefined ? [] : Array.isArray(value) ? value : [value];
const first = (value: string | string[] | undefined) => list(value)[0];

/**
 * Reads M3's filters from the URL (`?skill=<id>&budget=under-100k
 * &deadline=within-7-days&sort=budget-high&q=react&page=2`), dropping
 * anything invalid instead of failing.
 */
export function parseJobFilters(params: JobSearchParams): JobFilters {
  const page = Number(first(params.page));
  return {
    skills: [...new Set(list(params.skill).filter((id) => UUID.test(id)))].slice(0, 10),
    budget: fromUrlValue(JOB_BUDGETS, first(params.budget)),
    deadline: fromUrlValue(JOB_DEADLINES, first(params.deadline)),
    q: (first(params.q) ?? '').trim().slice(0, 100),
    sort: fromUrlValue(JOB_SORTS, first(params.sort)) ?? JobSort.NEWEST,
    page: Number.isInteger(page) && page > 1 ? Math.min(page, 10_000) : 1,
  };
}

/** The API query for these filters. */
export function toJobQuery(filters: JobFilters): JobListQuery {
  return {
    ...(filters.skills.length ? { skill: filters.skills } : {}),
    ...(filters.budget ? { budget: filters.budget } : {}),
    ...(filters.deadline ? { deadline: filters.deadline } : {}),
    ...(filters.q ? { q: filters.q } : {}),
    sort: filters.sort,
    page: filters.page,
  };
}

/** Whether any filter narrows the list (sorting and paging don't). */
export function hasJobFilters(filters: JobFilters): boolean {
  return Boolean(filters.skills.length || filters.budget || filters.deadline || filters.q);
}
