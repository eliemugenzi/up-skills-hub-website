import type { Course } from '@up-skills-hub/shared';

/**
 * What the registration form (P4) offers, taken from the catalogue:
 * - `programs`: every training program except languages (1–37 in the guide);
 * - `languages`: each language level on its own (English A1, French B2…)
 *   and the exam preparation programs as a whole.
 * The Academic Internship is its own path in the form, not listed here.
 */
export function registrationChoices(courses: Course[]) {
  const isLanguage = (course: Course) => course.category === 'languages-exams';
  return {
    programs: courses.filter((course) => !isLanguage(course)),
    languages: courses
      .filter(isLanguage)
      .flatMap((course) =>
        course.options?.kind === 'levels'
          ? course.options.items.map((item) => ({ slug: item.slug, name: item.label }))
          : [{ slug: course.slug, name: course.name }],
      ),
  };
}
