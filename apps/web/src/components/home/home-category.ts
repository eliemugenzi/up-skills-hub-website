import { COURSE_CATEGORIES, type CourseCategory } from '@up-skills-hub/shared';
import { fromUrlValue } from '@/lib/url-enum';

/** Reads `?category=` from the home URL, ignoring unknown values (FR-HOME-03). */
export function parseHomeCategory(value: string | string[] | undefined): CourseCategory | null {
  return fromUrlValue(COURSE_CATEGORIES, Array.isArray(value) ? value[0] : value);
}
