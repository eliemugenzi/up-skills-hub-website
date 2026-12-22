import type { CourseCategory } from '@up-skills-hub/shared';

/**
 * Text lines shown with a category on the Programs page: language packages
 * that are not programs of their own (Professional Course & Career Guide).
 */
export const sampleCategoryNotes: Partial<Record<CourseCategory, string[]>> = {
  LANGUAGES_EXAMS: ['Full Package – All Programs About Language', 'Candida Libre Preparation'],
};
