import { COURSE_CATEGORIES, type TrainingCategory } from '@up-skills-hub/shared';

/** The training categories in website order (every category but the internship). */
export const TRAINING_CATEGORIES = COURSE_CATEGORIES.filter(
  (category): category is TrainingCategory => category !== 'ACADEMIC_INTERNSHIP',
);
