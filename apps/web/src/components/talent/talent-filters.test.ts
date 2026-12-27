import { describe, expect, it } from 'vitest';
import { hasTalentFilters, parseTalentFilters, toTalentQuery } from './talent-filters';

const REACT = '11111111-1111-4111-8111-111111111111';
const FIGMA = '22222222-2222-4222-8222-222222222222';

describe('parseTalentFilters (M1)', () => {
  it('reads every filter from kebab-case URL values', () => {
    const filters = parseTalentFilters({
      skill: [REACT, FIGMA, REACT],
      category: 'ai-data',
      rating: '4.5',
      q: '  react  ',
      sort: 'most-tasks',
      page: '3',
    });
    expect(filters).toEqual({
      skills: [REACT, FIGMA],
      category: 'AI_DATA',
      minRating: 4.5,
      q: 'react',
      sort: 'MOST_TASKS',
      page: 3,
    });
    expect(hasTalentFilters(filters)).toBe(true);
    expect(toTalentQuery(filters)).toEqual({
      skill: [REACT, FIGMA],
      category: 'AI_DATA',
      minRating: 4.5,
      q: 'react',
      sort: 'MOST_TASKS',
      page: 3,
    });
  });

  it('drops invalid values instead of failing', () => {
    const filters = parseTalentFilters({
      skill: 'not-a-uuid',
      category: 'robotics',
      rating: '3',
      sort: 'cheapest',
      page: '-2',
    });
    expect(filters).toEqual({
      skills: [],
      category: null,
      minRating: null,
      q: '',
      sort: 'TOP_RATED',
      page: 1,
    });
    expect(hasTalentFilters(filters)).toBe(false);
    expect(toTalentQuery(filters)).toEqual({ sort: 'TOP_RATED', page: 1 });
  });
});
