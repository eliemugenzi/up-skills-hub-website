import {
  DISPUTE_OUTCOMES,
  DISPUTE_REASONS,
  DISPUTE_STATUSES,
  DisputeOutcome,
  DisputeParty,
  DisputeReason,
  DisputeStatus,
  TaskStatus,
} from '@up-skills-hub/shared';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { Task } from '../tasks/task.entity';

/**
 * FR-HIR-07: a dispute either side opens on a task in progress or recently
 * completed. At most one is open per task (partial unique index).
 */
@Entity('disputes')
export class Dispute extends BaseEntity {
  /** DSP-YYYY-NNN, shown to admins as the case number. */
  @Column({ type: 'varchar', length: 20, unique: true })
  reference: string;

  @Column({ name: 'task_id', type: 'uuid' })
  taskId: string;

  @ManyToOne(() => Task, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'task_id' })
  task?: Task;

  @Column({ name: 'opened_by_user_id', type: 'uuid', nullable: true })
  openedByUserId: string | null;

  @Column({
    name: 'opened_by_party',
    type: 'enum',
    enum: Object.values(DisputeParty),
    enumName: 'dispute_party',
  })
  openedByParty: DisputeParty;

  @Column({ type: 'enum', enum: DISPUTE_REASONS, enumName: 'dispute_reason' })
  reason: DisputeReason;

  @Column({ type: 'varchar', length: 1000 })
  description: string;

  @Column({
    name: 'task_status_before',
    type: 'enum',
    enum: Object.values(TaskStatus),
    enumName: 'task_status',
  })
  taskStatusBefore: TaskStatus;

  @Column({
    type: 'enum',
    enum: DISPUTE_STATUSES,
    enumName: 'dispute_status',
    default: DisputeStatus.OPEN,
  })
  status: DisputeStatus;

  @Column({ type: 'enum', enum: DISPUTE_OUTCOMES, enumName: 'dispute_outcome', nullable: true })
  outcome: DisputeOutcome | null;

  @Column({ name: 'resolution_note', type: 'varchar', length: 1000, nullable: true })
  resolutionNote: string | null;

  @Column({ name: 'ratings_hidden', type: 'boolean', default: false })
  ratingsHidden: boolean;

  @Column({ name: 'resolved_at', type: 'timestamptz', nullable: true })
  resolvedAt: Date | null;

  @Column({ name: 'resolved_by', type: 'uuid', nullable: true })
  resolvedBy: string | null;
}
