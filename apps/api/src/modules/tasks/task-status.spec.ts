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
    [TaskStatus.DISPUTED, TaskStatus.IN_PROGRESS],
    [TaskStatus.DISPUTED, TaskStatus.COMPLETED],
  ])('allows %s → %s', (from, to) => {
    expect(canTransition(from, to)).toBe(true);
  });

  it.each([
    [TaskStatus.PENDING_PAYMENT, TaskStatus.OPEN],
    [TaskStatus.OPEN, TaskStatus.REJECTED],
    [TaskStatus.IN_PROGRESS, TaskStatus.CANCELLED],
    [TaskStatus.PENDING_APPROVAL, TaskStatus.DISPUTED],
    [TaskStatus.COMPLETED, TaskStatus.OPEN],
    [TaskStatus.DISPUTED, TaskStatus.OPEN],
    [TaskStatus.DISPUTED, TaskStatus.CANCELLED],
  ])('refuses %s → %s with a 409', (from, to) => {
    expect(canTransition(from, to)).toBe(false);
    expect(() => assertTransition(from, to)).toThrow(/cannot become/);
  });

  it('ends at REJECTED, CANCELLED and EXPIRED', () => {
    for (const status of [TaskStatus.REJECTED, TaskStatus.CANCELLED, TaskStatus.EXPIRED]) {
      expect(TASK_TRANSITIONS[status]).toEqual([]);
    }
  });
});
