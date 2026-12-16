import { estimatedTotal } from '@up-skills-hub/shared';
import { createTranslator } from 'next-intl';
import messages from '../../../messages/en/course-card.json';
import { formatDuration, formatMonthlyFee } from './program-format';

const translate = createTranslator({ locale: 'en', messages, namespace: 'CourseCard' });
// The helpers take any translator for the namespace; widen the typed keys for the test.
const t = (key: string, values?: Record<string, string | number>) =>
  translate(key as Parameters<typeof translate>[0], values);

describe('program display rules', () => {
  it('shows the fee per month, or "Fee to be confirmed"', () => {
    expect(formatMonthlyFee(t, 70000)).toBe('70,000 RWF / month');
    expect(formatMonthlyFee(t, null)).toBe('Fee to be confirmed');
  });

  it('shows months or weeks, or "Duration to be confirmed"', () => {
    expect(formatDuration(t, { value: 2, unit: 'months' })).toBe('2 months');
    expect(formatDuration(t, { value: 1, unit: 'months' })).toBe('1 month');
    expect(formatDuration(t, { value: 6, unit: 'weeks' })).toBe('6 weeks');
    expect(formatDuration(t, null)).toBe('Duration to be confirmed');
  });

  it('estimates a total only for month-based programs with a confirmed fee', () => {
    expect(estimatedTotal({ monthlyFee: 70000, duration: { value: 5, unit: 'months' } })).toBe(
      350000,
    );
    // Rows 40 and 41: week-based.
    expect(estimatedTotal({ monthlyFee: 70000, duration: { value: 6, unit: 'weeks' } })).toBeNull();
    // Row 37: CPA, fee and duration to be confirmed.
    expect(estimatedTotal({ monthlyFee: null, duration: null })).toBeNull();
  });
});
