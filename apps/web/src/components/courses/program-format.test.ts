import { estimatedTotal } from '@up-skills-hub/shared';
import { createTranslator } from 'next-intl';
import messages from '../../../messages/en/course-card.json';
import { formatDuration, formatFee } from './program-format';

const translate = createTranslator({ locale: 'en', messages, namespace: 'CourseCard' });
// The helpers take any translator for the namespace; widen the typed keys for the test.
const t = (key: string, values?: Record<string, string | number>) =>
  translate(key as Parameters<typeof translate>[0], values);

describe('program display rules', () => {
  it('shows the fee per month or paid once, or "Fee to be confirmed"', () => {
    expect(formatFee(t, 70000, 'MONTHLY')).toBe('70,000 RWF / month');
    expect(formatFee(t, 70000, 'ONCE')).toBe('70,000 RWF, paid once');
    expect(formatFee(t, null, 'ONCE')).toBe('Fee to be confirmed');
  });

  it('shows months or weeks, or "Duration to be confirmed"', () => {
    expect(formatDuration(t, { value: 2, unit: 'MONTHS' })).toBe('2 months');
    expect(formatDuration(t, { value: 1, unit: 'MONTHS' })).toBe('1 month');
    expect(formatDuration(t, { value: 6, unit: 'WEEKS' })).toBe('6 weeks');
    expect(formatDuration(t, null)).toBe('Duration to be confirmed');
  });

  it('estimates a total for monthly programs counted in months, with a confirmed fee', () => {
    const monthly = { paymentFrequency: 'MONTHLY' } as const;
    expect(estimatedTotal({ ...monthly, fee: 70000, duration: { value: 5, unit: 'MONTHS' } })).toBe(
      350000,
    );
    // Row 37: CPA, fee and duration to be confirmed.
    expect(estimatedTotal({ paymentFrequency: 'ONCE', fee: null, duration: null })).toBeNull();
  });
});
