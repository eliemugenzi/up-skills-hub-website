import { type Course, type InternshipProgram } from '@up-skills-hub/shared';
import { render } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { type ReactElement } from 'react';
import common from '../../../messages/en/common.json';
import courseCard from '../../../messages/en/course-card.json';
import courseDetails from '../../../messages/en/course-details.json';
import courses from '../../../messages/en/courses.json';

const messages = { ...common, ...courseCard, ...courses, ...courseDetails };

/** Renders with the real English messages for the course screens. */
export function renderWithIntl(ui: ReactElement) {
  return render(
    <NextIntlClientProvider locale="en" messages={messages}>
      {ui}
    </NextIntlClientProvider>,
  );
}

/** A complete course for tests; override only what the test is about. */
export function makeCourse(overrides: Partial<Course> = {}): Course {
  return {
    kind: 'TRAINING',
    number: 1,
    slug: 'test-course',
    name: 'Test Course',
    category: 'SOFTWARE_DEVELOPMENT',
    icon: 'layout',
    shortDescription: 'A short description.',
    overview: 'An overview.',
    skillsLearned: ['Skill A'],
    jobs: ['Job A'],
    tools: ['Tool A'],
    businessIdeas: ['Idea A'],
    duration: { value: 3, unit: 'MONTHS' },
    options: null,
    level: 'Beginner friendly',
    modes: ['ONLINE', 'ONSITE'],
    fee: 70000,
    paymentFrequency: 'MONTHLY',
    schedule: [],
    requirements: [],
    faqs: [],
    outlinePdfUrl: null,
    imageUrl: null,
    startAnytime: true,
    ...overrides,
  };
}

/** The internship catalogue entry for tests. */
export function makeInternshipProgram(
  overrides: Partial<InternshipProgram> = {},
): InternshipProgram {
  return {
    kind: 'INTERNSHIP',
    number: 42,
    slug: 'academic-internship',
    name: 'Academic Internship & Mentorship Program',
    category: 'ACADEMIC_INTERNSHIP',
    icon: 'graduation-cap',
    shortDescription: 'Real-world experience with mentorship.',
    durationNote: 'Based on recommendation letter',
    levels: [
      {
        level: 'Secondary students',
        duration: 'Based on recommendation letter',
        programFee: 0,
        mentorshipFee: 25000,
        requirements: 'Recommendation letter and laptop',
      },
    ],
    ...overrides,
  };
}
