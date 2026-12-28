import { TRAINER_ASSIGNMENT_SOURCES, type TrainerAssignmentSource } from '@up-skills-hub/shared';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { User } from '../users/user.entity';
import { TrainerAssignment } from './trainer-assignment.entity';

/** FR-TRA-07: date, from, to, by and reason of every assignment and change. */
@Entity('trainer_assignment_history')
export class TrainerAssignmentHistory extends BaseEntity {
  @Index('IDX_trainer_history_assignment')
  @Column({ name: 'assignment_id', type: 'uuid' })
  assignmentId: string;

  @ManyToOne(() => TrainerAssignment, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'assignment_id' })
  assignment?: TrainerAssignment;

  @Column({ name: 'from_trainer_id', type: 'uuid', nullable: true })
  fromTrainerId: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'from_trainer_id' })
  fromTrainer?: User | null;

  @Column({ name: 'to_trainer_id', type: 'uuid', nullable: true })
  toTrainerId: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'to_trainer_id' })
  toTrainer?: User | null;

  /** Null when the system made the change (a trainer was deactivated). */
  @Column({ name: 'changed_by', type: 'uuid', nullable: true })
  changedBy: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'changed_by' })
  changer?: User | null;

  @Column({ type: 'varchar', length: 300, nullable: true })
  reason: string | null;

  @Column({
    type: 'enum',
    enum: TRAINER_ASSIGNMENT_SOURCES,
    enumName: 'trainer_assignment_source',
    nullable: true,
  })
  source: TrainerAssignmentSource | null;

  /** FR-TRA-06: pending certificate requests moved with the change (from PR 5). */
  @Column({ name: 'moved_pending_requests', type: 'boolean', default: false })
  movedPendingRequests: boolean;

  @Column({ name: 'changed_at', type: 'timestamptz', default: () => 'now()' })
  changedAt: Date;
}
