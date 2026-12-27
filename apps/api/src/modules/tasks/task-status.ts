import { ErrorCode, TaskStatus } from '@up-skills-hub/shared';
import { HttpStatus } from '@nestjs/common';
import { ApiException } from '../../common/exceptions/api.exception';

/**
 * The task status machine (CLAUDE.md, FR-HIR-03), defined once here:
 * PENDING_PAYMENT → PENDING_APPROVAL → OPEN → IN_PROGRESS → COMPLETED, plus
 * REJECTED (from PENDING_APPROVAL), CANCELLED (by the employer before a
 * trainee is selected, or when an admin refunds a task still in review),
 * EXPIRED (deadline passed with nobody selected) and DISPUTED (from
 * IN_PROGRESS or COMPLETED). Resolving a dispute (AD14) returns the task to
 * IN_PROGRESS (withdrawn while in progress) or closes it as COMPLETED.
 */
export const TASK_TRANSITIONS: Record<TaskStatus, readonly TaskStatus[]> = {
  PENDING_PAYMENT: [TaskStatus.PENDING_APPROVAL, TaskStatus.CANCELLED],
  PENDING_APPROVAL: [TaskStatus.OPEN, TaskStatus.REJECTED, TaskStatus.CANCELLED],
  OPEN: [TaskStatus.IN_PROGRESS, TaskStatus.CANCELLED, TaskStatus.EXPIRED],
  IN_PROGRESS: [TaskStatus.COMPLETED, TaskStatus.DISPUTED],
  COMPLETED: [TaskStatus.DISPUTED],
  REJECTED: [],
  CANCELLED: [],
  EXPIRED: [],
  DISPUTED: [TaskStatus.IN_PROGRESS, TaskStatus.COMPLETED],
};

export function canTransition(from: TaskStatus, to: TaskStatus): boolean {
  return TASK_TRANSITIONS[from].includes(to);
}

/** Throws a 409 when the task cannot move from `from` to `to`. */
export function assertTransition(from: TaskStatus, to: TaskStatus): void {
  if (!canTransition(from, to)) {
    throw new ApiException(
      HttpStatus.CONFLICT,
      ErrorCode.CONFLICT,
      `This task is ${from.toLowerCase().replace(/_/g, ' ')} and cannot become ${to
        .toLowerCase()
        .replace(/_/g, ' ')}.`,
    );
  }
}
