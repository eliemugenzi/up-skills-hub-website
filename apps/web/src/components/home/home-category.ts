import { COURSE_CATEGORIES, type CourseCategory } from '@up-skills-hub/shared';

/** Reads `?category=` from the home URL, ignoring unknown values (FR-HOME-03). */
export function parseHomeCategory(value: string | string[] | undefined): CourseCategory | null {
  const category = Array.isArray(value) ? value[0] : value;
  return (COURSE_CATEGORIES as readonly string[]).includes(category ?? '')
    ? (category as CourseCategory)
    : null;
}
