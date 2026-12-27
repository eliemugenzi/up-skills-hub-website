import { TaskStatus } from '@up-skills-hub/shared';
import { canOpenDispute } from './dispute-view';

const now = new Date('2027-03-15T10:00:00Z');
const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000);

describe('canOpenDispute (FR-HIR-07)', () => {
  it('allows a task in progress', () => {
    expect(canOpenDispute(TaskStatus.IN_PROGRESS, null, now)).toBe(true);
  });

  it('allows a completed task for 14 days, then not', () => {
    expect(canOpenDispute(TaskStatus.COMPLETED, daysAgo(13), now)).toBe(true);
    expect(canOpenDispute(TaskStatus.COMPLETED, daysAgo(14), now)).toBe(true);
    expect(canOpenDispute(TaskStatus.COMPLETED, daysAgo(14.01), now)).toBe(false);
  });

  it('refuses other statuses, including one already disputed', () => {
    for (const status of [
      TaskStatus.OPEN,
      TaskStatus.DISPUTED,
      TaskStatus.CANCELLED,
      TaskStatus.PENDING_APPROVAL,
    ]) {
      expect(canOpenDispute(status, daysAgo(1), now)).toBe(false);
    }
  });
});
