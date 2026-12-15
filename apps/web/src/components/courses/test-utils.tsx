import { type Course } from '@up-skills-hub/shared';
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
    slug: 'test-course',
    name: 'Test Course',
    category: 'software-development',
    icon: 'layout',
    shortDescription: 'A short description.',
    overview: 'An overview.',
    skillsLearned: ['Skill A'],
    jobs: ['Job A'],
    tools: ['Tool A'],
    businessIdeas: ['Idea A'],
    duration: '3 months',
    durationMonths: 3,
    level: 'Beginner friendly',
    modes: ['online', 'onsite'],
    monthlyFee: 70000,
    schedule: [],
    requirements: [],
    faqs: [],
    outlinePdfUrl: null,
    imageUrl: null,
    startAnytime: true,
    sortOrder: 1,
    ...overrides,
  };
}
