import { type CourseCategory } from '@up-skills-hub/shared';
import categoryMessages from '../../../messages/en/course-card.json';
import {
  categoryCounts,
  coursesHref,
  filterPrograms,
  hasActiveFilters,
  paginate,
  parseCourseFilters,
} from './course-filters';
import { makeCourse, makeInternshipProgram } from './test-utils';

const label = (category: CourseCategory) => categoryMessages.CourseCard.categories[category];

const programs = [
  makeInternshipProgram({ number: 42 }),
  makeCourse({
    number: 2,
    slug: 'frontend',
    name: 'Frontend Development',
    category: 'software-development',
    shortDescription: 'Build websites with React for desktop and mobile.',
    monthlyFee: 70000,
  }),
  makeCourse({
    number: 9,
    slug: 'mobile',
    name: 'Mobile App Development',
    category: 'software-development',
    shortDescription: 'Flutter apps.',
    monthlyFee: 80000,
  }),
  makeCourse({
    number: 21,
    slug: 'excel',
    name: 'Microsoft Excel for Business',
    category: 'office-professional',
    shortDescription: 'Budgets and reports.',
    tools: ['Power Query'],
    monthlyFee: 60000,
  }),
  makeCourse({
    number: 37,
    slug: 'cpa',
    name: 'CPA Examination Preparation',
    category: 'accounting-finance',
    shortDescription: 'Exam revision.',
    monthlyFee: null,
    duration: null,
  }),
  makeCourse({
    number: 40,
    slug: 'english-exams',
    name: 'English Exam Preparation',
    category: 'languages-exams',
    shortDescription: 'Mock exams.',
    monthlyFee: 70000,
    duration: { value: 6, unit: 'weeks' },
    options: {
      kind: 'exams',
      items: [{ slug: 'ielts', label: 'IELTS Academic & General Training' }],
    },
  }),
];
const slugs = (list: { slug: string }[]) => list.map((program) => program.slug);
const run = (filters: Partial<ReturnType<typeof parseCourseFilters>>) =>
  slugs(filterPrograms(programs, { ...parseCourseFilters({}), ...filters }, label));

describe('parseCourseFilters', () => {
  it('reads valid values and trims the search', () => {
    expect(parseCourseFilters({ category: 'ai-data', q: '  react ', sort: 'price-asc' })).toEqual({
      category: 'ai-data',
      q: 'react',
      sort: 'price-asc',
      page: 1,
    });
  });

  it('accepts the Academic Internship tab', () => {
    expect(parseCourseFilters({ category: 'academic-internship' }).category).toBe(
      'academic-internship',
    );
  });

  it('falls back to "all" and "featured" for unknown or repeated values', () => {
    expect(parseCourseFilters({ category: ['x', 'ai-data'], sort: 'name' })).toEqual({
      category: null,
      q: '',
      sort: 'featured',
      page: 1,
    });
  });

  it('reads the page, falling back to 1 for anything that is not a positive whole number', () => {
    expect(parseCourseFilters({ page: '3' }).page).toBe(3);
    for (const page of ['0', '-2', '1.5', 'two', '']) {
      expect(parseCourseFilters({ page }).page).toBe(1);
    }
  });

  it('caps very long searches', () => {
    expect(parseCourseFilters({ q: 'a'.repeat(200) }).q).toHaveLength(80);
  });
});

describe('filterPrograms (FR-CRS-02)', () => {
  it('lists programs in guide order when nothing is filtered (FR-CRS-03)', () => {
    expect(run({})).toEqual([
      'frontend',
      'mobile',
      'excel',
      'cpa',
      'english-exams',
      'academic-internship',
    ]);
    expect(hasActiveFilters(parseCourseFilters({}))).toBe(false);
  });

  it('filters by category, including the internship', () => {
    expect(run({ category: 'software-development' })).toEqual(['frontend', 'mobile']);
    expect(run({ category: 'academic-internship' })).toEqual(['academic-internship']);
  });

  it('searches names, descriptions, categories, tools and exams', () => {
    expect(run({ q: 'DEVELOP' })).toEqual(['frontend', 'mobile']);
    expect(run({ q: 'power query' })).toEqual(['excel']);
    expect(run({ q: 'ielts' })).toEqual(['english-exams']);
    expect(run({ q: 'languages exam' })).toEqual(['english-exams']);
    expect(run({ q: 'mentorship' })).toEqual(['academic-internship']);
    expect(run({ q: 'cooking' })).toEqual([]);
  });

  it('matches every word in any order, ignoring accents and punctuation', () => {
    expect(run({ q: 'business excel' })).toEqual(['excel']);
    expect(run({ q: 'Frontênd-development' })).toEqual(['frontend']);
    expect(run({ q: 'excel react' })).toEqual([]);
  });

  it('puts name matches first while searching', () => {
    // Frontend (no. 2) mentions mobile in its description; Mobile App Development (no. 9) in its name.
    expect(run({ q: 'mobile' })).toEqual(['mobile', 'frontend']);
    expect(run({ q: 'mobile react' })).toEqual(['frontend']);
  });

  it('sorts by monthly fee with programs without one last, in guide order', () => {
    expect(run({ sort: 'price-asc' })).toEqual([
      'excel',
      'frontend',
      'english-exams',
      'mobile',
      'cpa',
      'academic-internship',
    ]);
    expect(run({ sort: 'price-desc' })).toEqual([
      'mobile',
      'frontend',
      'english-exams',
      'excel',
      'cpa',
      'academic-internship',
    ]);
  });
});

describe('paginate', () => {
  const items = Array.from({ length: 42 }, (_, i) => i + 1);

  it('shows 12 a page with the positions shown', () => {
    expect(paginate(items, 1)).toMatchObject({
      page: 1,
      pageCount: 4,
      start: 1,
      end: 12,
      total: 42,
    });
    expect(paginate(items, 4)).toMatchObject({ page: 4, start: 37, end: 42 });
    expect(paginate(items, 4).items).toHaveLength(6);
  });

  it('shows the last page for a page past the end, and one empty page for no results', () => {
    expect(paginate(items, 99).page).toBe(4);
    expect(paginate([], 3)).toMatchObject({ page: 1, pageCount: 1, start: 0, end: 0, items: [] });
  });
});

describe('categoryCounts', () => {
  it('counts the programs each tab would show with the current search', () => {
    const all = categoryCounts(programs, parseCourseFilters({}), label);
    expect(all.all).toBe(programs.length);
    expect(all['academic-internship']).toBe(1);
    const searched = categoryCounts(
      programs,
      parseCourseFilters({ q: 'frontend', category: 'ai-data' }),
      label,
    );
    expect(searched.all).toBe(1);
    expect(searched['software-development']).toBe(1);
    expect(searched['ai-data']).toBe(0);
  });
});

describe('coursesHref', () => {
  it('keeps the filters and leaves defaults out', () => {
    expect(coursesHref(parseCourseFilters({}), 1)).toBe('/courses');
    expect(
      coursesHref(parseCourseFilters({ category: 'ai-data', q: 'data', sort: 'price-asc' }), 2),
    ).toBe('/courses?category=ai-data&q=data&sort=price-asc&page=2');
  });
});
