import { FeeMonthStatus, EnrolmentStatus } from '@up-skills-hub/shared';

export const ENROLMENT_TONES = {
  [EnrolmentStatus.ACTIVE]: 'warning',
  [EnrolmentStatus.COMPLETED]: 'success',
  [EnrolmentStatus.WITHDRAWN]: 'neutral',
} as const;

export const FEE_TONES = {
  [FeeMonthStatus.PAID]: 'success',
  [FeeMonthStatus.DUE]: 'warning',
  [FeeMonthStatus.OVERDUE]: 'error',
  [FeeMonthStatus.UPCOMING]: 'neutral',
} as const;

const monthFormat = new Intl.DateTimeFormat('en-GB', {
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

/** "Nov 2026" for a YYYY-MM-01 month. */
export const monthLabel = (month: string) => monthFormat.format(new Date(`${month}T00:00:00Z`));
