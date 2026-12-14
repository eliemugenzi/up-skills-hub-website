'use client';

import { useTranslations } from 'next-intl';
import { Select } from '@/components/ui/select';
import { COURSE_SORTS, type CourseSort } from './course-filters';
import { useCourseParams } from './use-course-params';

/** Sort order for the course grid; "featured" is the Admin's order (FR-CRS-03). */
export function CourseSortSelect() {
  const t = useTranslations('Courses.filters');
  const { get, setParam } = useCourseParams();
  const current = get('sort');
  const value = (COURSE_SORTS as readonly string[]).includes(current ?? '')
    ? (current as CourseSort)
    : 'featured';

  return (
    <div>
      <label htmlFor="course-sort" className="sr-only">
        {t('sortLabel')}
      </label>
      <Select
        id="course-sort"
        value={value}
        onChange={(event) =>
          setParam('sort', event.target.value === 'featured' ? null : event.target.value)
        }
      >
        {COURSE_SORTS.map((sort) => (
          <option key={sort} value={sort}>
            {t(`sort.${sort}`)}
          </option>
        ))}
      </Select>
    </div>
  );
}
