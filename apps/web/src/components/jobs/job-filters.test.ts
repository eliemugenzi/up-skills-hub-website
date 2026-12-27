import { JobBudget, JobDeadline, JobSort } from '@up-skills-hub/shared';
import { describe, expect, it } from 'vitest';
import { hasJobFilters, parseJobFilters, toJobQuery } from './job-filters';

const ID = '0d5a2c1e-1111-4222-8333-444455556666';

describe('parseJobFilters (M3)', () => {
  it('reads kebab-case URL values and repeated skills', () => {
    const filters = parseJobFilters({
      skill: [ID, ID, 'not-an-id'],
      budget: 'from-100k-to-300k',
      deadline: 'within-7-days',
      sort: 'deadline-soon',
      q: '  react  ',
      page: '3',
    });
    expect(filters).toEqual({
      skills: [ID],
      budget: JobBudget.FROM_100K_TO_300K,
      deadline: JobDeadline.WITHIN_7_DAYS,
      q: 'react',
      sort: JobSort.DEADLINE_SOON,
      page: 3,
    });
    expect(hasJobFilters(filters)).toBe(true);
  });

  it('drops invalid values instead of failing', () => {
    const filters = parseJobFilters({ budget: 'cheap', deadline: 'x', sort: 'random', page: '-2' });
    expect(filters).toMatchObject({ budget: null, deadline: null, sort: JobSort.NEWEST, page: 1 });
    expect(hasJobFilters(filters)).toBe(false);
  });

  it('builds the API query with only the filters that are set', () => {
    expect(toJobQuery(parseJobFilters({ q: 'logo' }))).toEqual({
      q: 'logo',
      sort: JobSort.NEWEST,
      page: 1,
    });
  });
});
