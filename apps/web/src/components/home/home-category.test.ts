import { COURSE_CATEGORIES } from '@up-skills-hub/shared';
import { describe, expect, it } from 'vitest';
import { parseHomeCategory } from './home-category';

describe('parseHomeCategory', () => {
  it('accepts a known category', () => {
    expect(parseHomeCategory(COURSE_CATEGORIES[0])).toBe(COURSE_CATEGORIES[0]);
  });

  it('uses the first value when the param repeats', () => {
    expect(parseHomeCategory([COURSE_CATEGORIES[1], COURSE_CATEGORIES[0]])).toBe(
      COURSE_CATEGORIES[1],
    );
  });

  it('ignores missing and unknown values', () => {
    expect(parseHomeCategory(undefined)).toBeNull();
    expect(parseHomeCategory('not-a-category')).toBeNull();
    expect(parseHomeCategory('')).toBeNull();
  });
});
