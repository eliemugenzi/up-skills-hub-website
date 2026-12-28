import { CERTIFICATE_STATUSES, type CertificateStatus } from '@up-skills-hub/shared';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { Program } from '../programs/program.entity';
import { Enrolment } from '../trainees/enrolment.entity';
import { TraineeProfile } from '../trainees/trainee-profile.entity';
import { User } from '../users/user.entity';

/**
 * A certificate of completion (FR-CRT-18..36). `number` is the holder's
 * Trainee or Intern ID, shared by their certificates for several programs;
 * at most one VALID certificate per enrolment (UQ_certificates_valid_enrolment).
 */
@Entity('certificates')
export class Certificate extends BaseEntity {
  @Column({ type: 'varchar', length: 40 })
  number: string;

  @Column({ name: 'trainee_profile_id', type: 'uuid' })
  traineeProfileId: string;

  @ManyToOne(() => TraineeProfile, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'trainee_profile_id' })
  traineeProfile?: TraineeProfile;

  @Column({ name: 'enrolment_id', type: 'uuid' })
  enrolmentId: string;

  @ManyToOne(() => Enrolment, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'enrolment_id' })
  enrolment?: Enrolment;

  @Column({ name: 'program_id', type: 'uuid' })
  programId: string;

  @ManyToOne(() => Program, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'program_id' })
  program?: Program;

  @Column({ name: 'recipient_name', type: 'varchar', length: 80 })
  recipientName: string;

  @Column({ name: 'program_label', type: 'varchar', length: 160 })
  programLabel: string;

  @Column({ name: 'start_date', type: 'date' })
  startDate: string;

  @Column({ name: 'end_date', type: 'date' })
  endDate: string;

  @Column({ name: 'issue_date', type: 'date' })
  issueDate: string;

  @Column({
    type: 'enum',
    enum: CERTIFICATE_STATUSES,
    enumName: 'certificate_status',
    default: 'VALID',
  })
  status: CertificateStatus;

  /** The current PDF version; each edit adds one (FR-CRT-21). */
  @Column({ type: 'int', default: 1 })
  version: number;

  /** Storage key of the current PDF; downloads always return this stored file. */
  @Column({ name: 'pdf_key', type: 'varchar', length: 200 })
  pdfKey: string;

  @Column({ name: 'issued_by', type: 'uuid', nullable: true })
  issuedById: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'issued_by' })
  issuedBy?: User | null;

  @Column({ name: 'revoked_at', type: 'timestamptz', nullable: true })
  revokedAt: Date | null;

  @Column({ name: 'revoke_reason', type: 'varchar', length: 300, nullable: true })
  revokeReason: string | null;
}
