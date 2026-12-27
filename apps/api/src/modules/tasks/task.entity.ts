import { RejectReason, type TaskAttachmentType, TaskStatus } from '@up-skills-hub/shared';
import { Column, Entity, JoinColumn, JoinTable, ManyToMany, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { EmployerProfile } from '../employers/employer-profile.entity';
import { Skill } from '../skills/skill.entity';

/** A file attached to a task, kept in storage under `tasks/<key>`. */
export interface StoredAttachment {
  key: string;
  name: string;
  size: number;
  type: TaskAttachmentType;
}

/** SRD §9 Task (FR-PST-01). Status changes go through task-status.ts only. */
@Entity('tasks')
export class Task extends BaseEntity {
  /** "TSK-2026-0041". */
  @Column({ type: 'varchar', length: 20, unique: true })
  reference: string;

  @Column({ name: 'employer_profile_id', type: 'uuid' })
  employerProfileId: string;

  @ManyToOne(() => EmployerProfile, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'employer_profile_id' })
  employer?: EmployerProfile;

  @Column({ type: 'varchar', length: 100 })
  title: string;

  @Column({ type: 'text' })
  description: string;

  @Column({ name: 'budget_rwf', type: 'integer' })
  budgetRwf: number;

  /** The posting fee at the settings in force when the task was saved. */
  @Column({ name: 'fee_rwf', type: 'integer' })
  feeRwf: number;

  /** Days after approval; the deadline date is set when the task goes live. */
  @Column({ name: 'deadline_days', type: 'integer', nullable: true })
  deadlineDays: number | null;

  @Column({ name: 'deadline_on', type: 'date', nullable: true })
  deadlineOn: string | null;

  @Column({ type: 'enum', enum: Object.values(TaskStatus), enumName: 'task_status' })
  status: TaskStatus;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  attachments: StoredAttachment[];

  @ManyToMany(() => Skill)
  @JoinTable({
    name: 'task_skills',
    joinColumn: { name: 'task_id' },
    inverseJoinColumn: { name: 'skill_id' },
  })
  skills?: Skill[];

  /** When the fee was paid and the task went to approval. */
  @Column({ name: 'submitted_at', type: 'timestamptz', nullable: true })
  submittedAt: Date | null;

  @Column({ name: 'approved_at', type: 'timestamptz', nullable: true })
  approvedAt: Date | null;

  @Column({ name: 'reviewed_at', type: 'timestamptz', nullable: true })
  reviewedAt: Date | null;

  @Column({ name: 'reviewed_by', type: 'uuid', nullable: true })
  reviewedBy: string | null;

  @Column({
    name: 'reject_reason',
    type: 'enum',
    enum: Object.values(RejectReason),
    enumName: 'task_reject_reason',
    nullable: true,
  })
  rejectReason: RejectReason | null;

  @Column({ name: 'reject_message', type: 'text', nullable: true })
  rejectMessage: string | null;

  /** Hiring (FR-HIR-01): the budget agreed with the hired trainee, and when. */
  @Column({ name: 'agreed_budget_rwf', type: 'integer', nullable: true })
  agreedBudgetRwf: number | null;

  @Column({ name: 'hired_at', type: 'timestamptz', nullable: true })
  hiredAt: Date | null;

  /** The work is due at the end of this day (Kigali). */
  @Column({ name: 'due_on', type: 'date', nullable: true })
  dueOn: string | null;

  /** FR-HIR-04: either side said the work is done; the employer then confirms. */
  @Column({ name: 'done_marked_at', type: 'timestamptz', nullable: true })
  doneMarkedAt: Date | null;

  @Column({ name: 'done_marked_by', type: 'uuid', nullable: true })
  doneMarkedBy: string | null;

  /** FR-HIR-04: when the employer confirmed completion; ratings open for 14 days. */
  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt: Date | null;

  @Column({ name: 'employer_rating_reminded_at', type: 'timestamptz', nullable: true })
  employerRatingRemindedAt: Date | null;

  @Column({ name: 'trainee_rating_reminded_at', type: 'timestamptz', nullable: true })
  traineeRatingRemindedAt: Date | null;
}
