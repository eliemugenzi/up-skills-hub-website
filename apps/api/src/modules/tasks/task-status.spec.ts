import { TaskStatus } from '@up-skills-hub/shared';
import { assertTransition, canTransition, TASK_TRANSITIONS } from './task-status';

describe('task status machine (FR-HIR-03)', () => {
  it('follows the main path', () => {
    const path = [
      TaskStatus.PENDING_PAYMENT,
      TaskStatus.PENDING_APPROVAL,
      TaskStatus.OPEN,
      TaskStatus.IN_PROGRESS,
      TaskStatus.COMPLETED,
    ];
    for (let i = 0; i < path.length - 1; i += 1) {
      expect(canTransition(path[i]!, path[i + 1]!)).toBe(true);
    }
  });

  it.each([
    [TaskStatus.PENDING_APPROVAL, TaskStatus.REJECTED],
    [TaskStatus.PENDING_PAYMENT, TaskStatus.CANCELLED],
    [TaskStatus.OPEN, TaskStatus.CANCELLED],
    [TaskStatus.OPEN, TaskStatus.EXPIRED],
    [TaskStatus.IN_PROGRESS, TaskStatus.DISPUTED],
    [TaskStatus.COMPLETED, TaskStatus.DISPUTED],
  ])('allows %s → %s', (from, to) => {
    expect(canTransition(from, to)).toBe(true);
  });

  it.each([
    [TaskStatus.PENDING_PAYMENT, TaskStatus.OPEN],
    [TaskStatus.OPEN, TaskStatus.REJECTED],
    [TaskStatus.IN_PROGRESS, TaskStatus.CANCELLED],
    [TaskStatus.PENDING_APPROVAL, TaskStatus.DISPUTED],
    [TaskStatus.COMPLETED, TaskStatus.OPEN],
  ])('refuses %s → %s with a 409', (from, to) => {
    expect(canTransition(from, to)).toBe(false);
    expect(() => assertTransition(from, to)).toThrow(/cannot become/);
  });

  it('ends at REJECTED, CANCELLED, EXPIRED and DISPUTED', () => {
    for (const status of [
      TaskStatus.REJECTED,
      TaskStatus.CANCELLED,
      TaskStatus.EXPIRED,
      TaskStatus.DISPUTED,
    ]) {
      expect(TASK_TRANSITIONS[status]).toEqual([]);
    }
  });
});
