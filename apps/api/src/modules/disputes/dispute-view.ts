import {
  DISPUTE_WINDOW_DAYS,
  type DisputeOutcome,
  type DisputeParty,
  type DisputeReason,
  type DisputeStatus,
  type TaskDispute,
  TaskStatus,
} from '@up-skills-hub/shared';
import { type DataSource, type EntityManager } from 'typeorm';

/*
 * Read helpers shared by Messages, E5 and T3 (no Nest dependencies, so the
 * messages module can use them without importing the disputes module).
 */

/**
 * FR-HIR-07: a dispute can be opened on a task in progress, or up to 14
 * days after it was completed. A disputed task can't get another one.
 */
export function canOpenDispute(
  status: TaskStatus,
  completedAt: Date | null,
  now = new Date(),
): boolean {
  if (status === TaskStatus.IN_PROGRESS) return true;
  if (status !== TaskStatus.COMPLETED || !completedAt) return false;
  return now.getTime() - completedAt.getTime() <= DISPUTE_WINDOW_DAYS * 86_400_000;
}

/** SQL for the same rule, given `t` is the tasks row. */
export const CAN_DISPUTE_SQL = `(t.status = 'IN_PROGRESS' OR (t.status = 'COMPLETED'
  AND t.completed_at > now() - interval '${DISPUTE_WINDOW_DAYS} days'))`;

interface DisputeRow {
  id: string;
  reference: string;
  reason: DisputeReason;
  description: string;
  status: DisputeStatus;
  opened_by_user_id: string | null;
  opened_by_party: DisputeParty;
  created_at: Date;
  outcome: DisputeOutcome | null;
  resolution_note: string | null;
  resolved_at: Date | null;
}

/** The task's latest dispute, as one of its two people sees it. */
export async function latestDispute(
  db: DataSource | EntityManager,
  taskId: string,
  viewerUserId: string,
): Promise<TaskDispute | null> {
  const [row] = (await db.query(
    `SELECT * FROM disputes WHERE task_id = $1 ORDER BY created_at DESC LIMIT 1`,
    [taskId],
  )) as DisputeRow[];
  if (!row) return null;
  return {
    id: row.id,
    reference: row.reference,
    reason: row.reason,
    description: row.description,
    status: row.status,
    openedByMe: row.opened_by_user_id === viewerUserId,
    openedAt: row.created_at.toISOString(),
    outcome: row.outcome,
    resolutionNote: row.resolution_note,
    resolvedAt: row.resolved_at?.toISOString() ?? null,
  };
}
