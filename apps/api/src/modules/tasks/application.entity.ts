import { ApplicationStatus } from '@up-skills-hub/shared';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { TraineeProfile } from '../trainees/trainee-profile.entity';
import { Task } from './task.entity';

/**
 * A trainee's or intern's application to an open task (FR-JOB-04). One per
 * person per task: withdrawing keeps the row, and applying again reuses it.
 */
@Entity('applications')
export class Application extends BaseEntity {
  @Column({ name: 'task_id', type: 'uuid' })
  taskId: string;

  @ManyToOne(() => Task, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'task_id' })
  task?: Task;

  @Column({ name: 'trainee_profile_id', type: 'uuid' })
  traineeProfileId: string;

  @ManyToOne(() => TraineeProfile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'trainee_profile_id' })
  trainee?: TraineeProfile;

  @Column({
    type: 'enum',
    enum: Object.values(ApplicationStatus),
    enumName: 'application_status',
    default: ApplicationStatus.PENDING,
  })
  status: ApplicationStatus;

  @Column({ name: 'cover_message', type: 'varchar', length: 1000 })
  coverMessage: string;

  @Column({ name: 'proposed_price_rwf', type: 'integer', nullable: true })
  proposedPriceRwf: number | null;

  @Column({ name: 'delivery_days', type: 'integer', nullable: true })
  deliveryDays: number | null;

  @Column({ name: 'applied_at', type: 'timestamptz', default: () => 'now()' })
  appliedAt: Date;

  @Column({ name: 'withdrawn_at', type: 'timestamptz', nullable: true })
  withdrawnAt: Date | null;

  /** When the employer shortlisted, declined, hired or passed over it. */
  @Column({ name: 'decided_at', type: 'timestamptz', nullable: true })
  decidedAt: Date | null;
}
