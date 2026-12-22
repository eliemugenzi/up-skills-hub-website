import { pickRelatedCourses } from './related-courses';
import { makeCourse } from './test-utils';

describe('pickRelatedCourses', () => {
  const current = makeCourse({ slug: 'frontend', category: 'SOFTWARE_DEVELOPMENT' });
  const all = [
    makeCourse({ slug: 'cybersecurity', category: 'CYBERSECURITY' }),
    current,
    makeCourse({ slug: 'office-professional', category: 'OFFICE_PROFESSIONAL' }),
    makeCourse({ slug: 'backend', category: 'SOFTWARE_DEVELOPMENT' }),
    makeCourse({ slug: 'design', category: 'DESIGN_MEDIA' }),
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
