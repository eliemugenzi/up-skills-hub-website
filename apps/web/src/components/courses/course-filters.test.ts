import { filterCourses, hasActiveFilters, parseCourseFilters } from './course-filters';
import { makeCourse } from './test-utils';

const courses = [
  makeCourse({
    slug: 'frontend',
    name: 'Frontend Development',
    category: 'development',
    price: { online: 120000, onsite: 150000 },
  }),
  makeCourse({
    slug: 'mobile',
    name: 'Mobile Development',
    category: 'development',
    modes: ['onsite'],
    price: { online: null, onsite: 140000 },
  }),
  makeCourse({
    slug: 'office',
    name: 'Microsoft Office',
    category: 'office',
    price: { online: 65000, onsite: 65000 },
  }),
  makeCourse({
    slug: 'free',
    name: 'Unpriced',
    category: 'data',
    price: { online: null, onsite: null },
  }),
];
const slugs = (list: { slug: string }[]) => list.map((course) => course.slug);

describe('parseCourseFilters', () => {
  it('reads valid values and trims the search', () => {
    expect(
      parseCourseFilters({ mode: 'online', category: 'data', q: '  react ', sort: 'price-asc' }),
    ).toEqual({ mode: 'online', category: 'data', q: 'react', sort: 'price-asc' });
  });

  it('falls back to "all" and "featured" for unknown or repeated values', () => {
    expect(parseCourseFilters({ mode: 'hybrid', category: ['x', 'data'], sort: 'name' })).toEqual({
      mode: null,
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

  it('filters by mode, category and name (case-insensitive)', () => {
    expect(slugs(filterCourses(courses, { ...base, mode: 'online' }))).toEqual([
      'frontend',
      'office',
      'free',
    ]);
    expect(slugs(filterCourses(courses, { ...base, category: 'development' }))).toEqual([
      'frontend',
      'mobile',
    ]);
    expect(slugs(filterCourses(courses, { ...base, q: 'DEVELOP', mode: 'onsite' }))).toEqual([
      'frontend',
      'mobile',
    ]);
    expect(filterCourses(courses, { ...base, q: 'cooking' })).toEqual([]);
  });

  it('sorts by lowest fee with unpriced courses last', () => {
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
