import { DeliverableStatus } from '@up-skills-hub/shared';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { TeamMember } from '../content/team-member.entity';
import { InternshipLevel } from '../programs/program.entity';
import { User } from '../users/user.entity';
import { Enrolment } from './enrolment.entity';

/** I2 (FR-INT-01): what staff set for one internship enrolment. */
@Entity('internships')
export class Internship {
  @PrimaryColumn({ name: 'enrolment_id', type: 'uuid' })
  enrolmentId: string;

  @OneToOne(() => Enrolment, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'enrolment_id' })
  enrolment?: Enrolment;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  /** Sets the fees; defaults from the registration's education level. */
  @Column({ name: 'level_id', type: 'uuid', nullable: true })
  levelId: string | null;

  @ManyToOne(() => InternshipLevel, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'level_id' })
  level?: InternshipLevel | null;

  /** From the recommendation letter. */
  @Column({ name: 'duration_months', type: 'smallint', nullable: true })
  durationMonths: number | null;

  @Column({ name: 'agreement_signed_on', type: 'date', nullable: true })
  agreementSignedOn: string | null;

  @Column({ name: 'mentor_id', type: 'uuid', nullable: true })
  mentorId: string | null;

  @ManyToOne(() => TeamMember, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'mentor_id' })
  mentor?: TeamMember | null;

  /** e.g. "Wed 30 Dec, 10:00". */
  @Column({ name: 'next_meeting', type: 'varchar', length: 80, nullable: true })
  nextMeeting: string | null;

  @Column({ name: 'project_title', type: 'varchar', length: 120, nullable: true })
  projectTitle: string | null;

  @Column({ name: 'project_description', type: 'varchar', length: 1000, nullable: true })
  projectDescription: string | null;
}

/** I2: a milestone of the intern's project, with their latest submission and the review. */
@Entity('internship_deliverables')
@Index('IDX_internship_deliverables_enrolment', ['enrolmentId', 'sortOrder'])
export class InternshipDeliverable extends BaseEntity {
  @Column({ name: 'enrolment_id', type: 'uuid' })
  enrolmentId: string;

  @ManyToOne(() => Enrolment, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'enrolment_id' })
  enrolment?: Enrolment;

  @Column({ type: 'varchar', length: 120 })
  title: string;

  @Column({ name: 'due_on', type: 'date', nullable: true })
  dueOn: string | null;

  @Column({ name: 'sort_order', type: 'integer' })
  sortOrder: number;

  @Column({
    type: 'enum',
    enum: Object.values(DeliverableStatus),
    enumName: 'deliverable_status',
    default: DeliverableStatus.PENDING,
  })
  status: DeliverableStatus;

  @Column({ name: 'file_key', type: 'varchar', length: 300, nullable: true })
  fileKey: string | null;

  @Column({ name: 'file_name', type: 'varchar', length: 200, nullable: true })
  fileName: string | null;

  @Column({ name: 'file_size', type: 'integer', nullable: true })
  fileSize: number | null;

  @Column({ name: 'file_type', type: 'varchar', length: 120, nullable: true })
  fileType: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  note: string | null;

  @Column({ name: 'submitted_at', type: 'timestamptz', nullable: true })
  submittedAt: Date | null;

  @Column({ name: 'review_comment', type: 'varchar', length: 500, nullable: true })
  reviewComment: string | null;

  @Column({ name: 'reviewed_at', type: 'timestamptz', nullable: true })
  reviewedAt: Date | null;

  @Column({ name: 'reviewed_by', type: 'uuid', nullable: true })
  reviewedBy: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'reviewed_by' })
  reviewer?: User | null;
}
