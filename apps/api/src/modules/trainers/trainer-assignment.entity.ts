import { TRAINER_ASSIGNMENT_SOURCES, type TrainerAssignmentSource } from '@up-skills-hub/shared';
import { Column, Entity, Index, JoinColumn, ManyToOne, OneToOne } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { Enrolment } from '../trainees/enrolment.entity';
import { User } from '../users/user.entity';

/**
 * FR-TRA-01: the one trainer of an enrolment (a program, or an intern's
 * area). No row, or a null trainer, means Unassigned (FR-TRA-04).
 */
@Entity('trainer_assignments')
export class TrainerAssignment extends BaseEntity {
  @Column({ name: 'enrolment_id', type: 'uuid', unique: true })
  enrolmentId: string;

  @OneToOne(() => Enrolment, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'enrolment_id' })
  enrolment?: Enrolment;

  @Index('IDX_trainer_assignments_trainer')
  @Column({ name: 'trainer_id', type: 'uuid', nullable: true })
  trainerId: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'trainer_id' })
  trainer?: User | null;

  @Column({ name: 'assigned_by', type: 'uuid', nullable: true })
  assignedBy: string | null;

  @Column({ name: 'assigned_at', type: 'timestamptz', default: () => 'now()' })
  assignedAt: Date;

  @Column({
    type: 'enum',
    enum: TRAINER_ASSIGNMENT_SOURCES,
    enumName: 'trainer_assignment_source',
    nullable: true,
  })
  source: TrainerAssignmentSource | null;
}
