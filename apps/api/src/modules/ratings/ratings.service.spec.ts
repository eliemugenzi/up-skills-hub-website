import { RatingDirection } from '@up-skills-hub/shared';
import { Rating } from './rating.entity';
import { rateUntil, toRatingDto } from './ratings.service';

describe('rating windows (FR-HIR-05)', () => {
  it('closes rating 14 days after completion', () => {
    const completed = new Date('2026-12-01T10:00:00Z');
    expect(rateUntil(completed).toISOString()).toBe('2026-12-15T10:00:00.000Z');
  });

  it('lets the author edit for 48 hours', () => {
    const rating = Object.assign(new Rating(), {
      id: '3f0f4f3c-6e1b-4a4c-9d7b-2a8f7a1c2b3d',
      createdAt: new Date('2026-12-01T10:00:00Z'),
      direction: RatingDirection.EMPLOYER_TO_TRAINEE,
      stars: 5,
      comment: null,
      tags: [],
    });
    expect(toRatingDto(rating)).toMatchObject({
      editableUntil: '2026-12-03T10:00:00.000Z',
      editable: false,
    });
    expect(toRatingDto(Object.assign(rating, { createdAt: new Date() })).editable).toBe(true);
  });
});
