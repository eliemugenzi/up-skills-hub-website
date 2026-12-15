import { filterCourses, hasActiveFilters, parseCourseFilters } from './course-filters';
import { makeCourse } from './test-utils';

const courses = [
  makeCourse({
    slug: 'frontend',
    name: 'Frontend Development',
    category: 'software-development',
    shortDescription: 'Build websites with React.',
    monthlyFee: 70000,
  }),
  makeCourse({
    slug: 'mobile',
    name: 'Mobile App Development',
    category: 'software-development',
    shortDescription: 'Flutter apps.',
    monthlyFee: 80000,
  }),
  makeCourse({
    slug: 'office',
    name: 'Microsoft Office',
    category: 'office-professional',
    shortDescription: 'Excel and Word.',
    monthlyFee: 60000,
  }),
  makeCourse({
    slug: 'free',
    name: 'Unpriced',
    category: 'ai-data',
    shortDescription: 'Fee on request.',
    monthlyFee: null,
  }),
];
const slugs = (list: { slug: string }[]) => list.map((course) => course.slug);

describe('parseCourseFilters', () => {
  it('reads valid values and trims the search', () => {
    expect(parseCourseFilters({ category: 'ai-data', q: '  react ', sort: 'price-asc' })).toEqual({
      category: 'ai-data',
      q: 'react',
      sort: 'price-asc',
    });
  });

  it('falls back to "all" and "featured" for unknown or repeated values', () => {
    expect(parseCourseFilters({ category: ['x', 'ai-data'], sort: 'name' })).toEqual({
      category: null,
      q: '',
      sort: 'featured',
    });
  });

  it('caps very long searches', () => {
    expect(parseCourseFilters({ q: 'a'.repeat(200) }).q).toHaveLength(80);
  });
});

describe('filterCourses (FR-CRS-02)', () => {
  const base = parseCourseFilters({});

  it('keeps the Admin order when nothing is filtered (FR-CRS-03)', () => {
    expect(slugs(filterCourses(courses, base))).toEqual(['frontend', 'mobile', 'office', 'free']);
    expect(hasActiveFilters(base)).toBe(false);
  });

  it('filters by category and by name or description (case-insensitive)', () => {
    expect(slugs(filterCourses(courses, { ...base, category: 'software-development' }))).toEqual([
      'frontend',
      'mobile',
    ]);
    expect(slugs(filterCourses(courses, { ...base, q: 'DEVELOP' }))).toEqual([
      'frontend',
      'mobile',
    ]);
    expect(slugs(filterCourses(courses, { ...base, q: 'excel' }))).toEqual(['office']);
    expect(filterCourses(courses, { ...base, q: 'cooking' })).toEqual([]);
  });

  it('sorts by monthly fee with fee-on-request programs last', () => {
    expect(slugs(filterCourses(courses, { ...base, sort: 'price-asc' }))).toEqual([
      'office',
      'frontend',
      'mobile',
      'free',
    ]);
    expect(slugs(filterCourses(courses, { ...base, sort: 'price-desc' }))).toEqual([
      'mobile',
      'frontend',
      'office',
      'free',
    ]);
  });
});
