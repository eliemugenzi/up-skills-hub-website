import { pickRelatedCourses } from './related-courses';
import { makeCourse } from './test-utils';

describe('pickRelatedCourses', () => {
  const current = makeCourse({ slug: 'frontend', category: 'development' });
  const all = [
    makeCourse({ slug: 'security', category: 'security' }),
    current,
    makeCourse({ slug: 'office', category: 'office' }),
    makeCourse({ slug: 'backend', category: 'development' }),
    makeCourse({ slug: 'design', category: 'design' }),
  ];

  it('puts the same category first, then the rest in Admin order, without the course itself', () => {
    expect(pickRelatedCourses(current, all).map((course) => course.slug)).toEqual([
      'backend',
      'security',
      'office',
    ]);
  });

  it('returns fewer when there are not enough courses', () => {
    expect(pickRelatedCourses(current, [current])).toEqual([]);
  });
});
