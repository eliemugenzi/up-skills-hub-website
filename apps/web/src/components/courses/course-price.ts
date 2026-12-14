import { type Course } from '@up-skills-hub/shared';

/** The lowest fee across the course's modes, and whether the modes differ in price. */
export function lowestPrice(course: Course): { amount: number; varies: boolean } | null {
  const prices = course.modes
    .map((mode) => course.price[mode])
    .filter((price): price is number => price !== null);
  if (!prices.length) return null;
  return { amount: Math.min(...prices), varies: new Set(prices).size > 1 };
}
