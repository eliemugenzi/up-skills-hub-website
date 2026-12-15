import { pickRelatedCourses } from './related-courses';
import { makeCourse } from './test-utils';

describe('pickRelatedCourses', () => {
  const current = makeCourse({ slug: 'frontend', category: 'software-development' });
  const all = [
    makeCourse({ slug: 'cybersecurity', category: 'cybersecurity' }),
    current,
    makeCourse({ slug: 'office-professional', category: 'office-professional' }),
    makeCourse({ slug: 'backend', category: 'software-development' }),
    makeCourse({ slug: 'design', category: 'design-media' }),
  ];

  it('puts the same category first, then the rest in Admin order, without the course itself', () => {
    expect(pickRelatedCourses(current, all).map((course) => course.slug)).toEqual([
      'backend',
      'cybersecurity',
      'office-professional',
    ]);
  });

  it('returns fewer when there are not enough courses', () => {
    expect(pickRelatedCourses(current, [current])).toEqual([]);
  });
});
