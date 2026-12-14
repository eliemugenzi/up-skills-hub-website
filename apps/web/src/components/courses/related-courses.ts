import { type Course } from '@up-skills-hub/shared';

/**
 * Courses to suggest under a course: the same category first, then the rest,
 * each group in the Admin's order. Never includes the course itself.
 */
export function pickRelatedCourses(course: Course, courses: Course[], limit = 3): Course[] {
  const others = courses.filter((other) => other.slug !== course.slug);
  return [
    ...others.filter((other) => other.category === course.category),
    ...others.filter((other) => other.category !== course.category),
  ].slice(0, limit);
}
