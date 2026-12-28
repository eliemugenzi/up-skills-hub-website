import {
  CERTIFICATE_REQUEST_STATUSES,
  type CertificateRequestStatus,
  type RequestDocumentKind,
} from '@up-skills-hub/shared';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { Program } from '../programs/program.entity';
import { Enrolment } from '../trainees/enrolment.entity';
import { TraineeProfile } from '../trainees/trainee-profile.entity';
import { Certificate } from './certificate.entity';

export type StoredRequestDocument = {
  key: string;
  name: string;
  size: number;
  type: string;
  uploadedAt: string;
};
export type StoredRequestDocuments = Partial<Record<RequestDocumentKind, StoredRequestDocument>>;

/**
 * A trainee's or intern's request for a certificate (FR-CRT-01..17). It is
 * reviewed by the enrolment's current trainer (trainer_assignments), so
 * reassigning or deactivating a trainer moves it with no extra step
 * (FR-CRT-47, FR-CRT-48). One open request per enrolment
 * (UQ_certificate_requests_open, FR-CRT-09).
 */
@Entity('certificate_requests')
@Index('UQ_certificate_requests_open', ['enrolmentId'], {
  unique: true,
  where: `"status" IN ('PENDING_REVIEW', 'CHANGES_REQUESTED', 'PENDING_APPROVAL')`,
})
export class CertificateRequest extends BaseEntity {
  @Index('IDX_certificate_requests_trainee')
  @Column({ name: 'trainee_profile_id', type: 'uuid' })
  traineeProfileId: string;

  @ManyToOne(() => TraineeProfile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'trainee_profile_id' })
  traineeProfile?: TraineeProfile;

  @Column({ name: 'enrolment_id', type: 'uuid' })
  enrolmentId: string;

  @ManyToOne(() => Enrolment, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'enrolment_id' })
  enrolment?: Enrolment;

  @Column({ name: 'program_id', type: 'uuid' })
  programId: string;

  @ManyToOne(() => Program, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'program_id' })
  program?: Program;

  @Index('IDX_certificate_requests_status')
  @Column({
    type: 'enum',
    enum: CERTIFICATE_REQUEST_STATUSES,
    enumName: 'certificate_request_status',
    default: 'PENDING_REVIEW',
  })
  status: CertificateRequestStatus;

  @Column({ name: 'recipient_name', type: 'varchar', length: 80 })
  recipientName: string;

  @Column({ name: 'program_label', type: 'varchar', length: 160 })
  programLabel: string;

  @Column({ name: 'start_date', type: 'date' })
  startDate: string;

  @Column({ name: 'end_date', type: 'date' })
  endDate: string;

  @Column({ name: 'project_name', type: 'varchar', length: 120 })
  projectName: string;

  @Column({ name: 'project_description', type: 'varchar', length: 1000 })
  projectDescription: string;

  @Column({ type: 'varchar', length: 1500 })
  accomplishments: string;

  @Column({ name: 'project_link', type: 'varchar', length: 300, nullable: true })
  projectLink: string | null;

  @Column({ name: 'live_link', type: 'varchar', length: 300, nullable: true })
  liveLink: string | null;

  /** Interns' final report and logbook (FR-CRT-05), stored privately. */
  @Column({ type: 'jsonb', default: () => "'{}'" })
  documents: StoredRequestDocuments;

  /** The latest (re)submission. */
  @Column({ name: 'submitted_at', type: 'timestamptz' })
  submittedAt: Date;

  /** When it reached its current status: the start of the wait in a queue (FR-CRT-17). */
  @Column({ name: 'status_changed_at', type: 'timestamptz' })
  statusChangedAt: Date;

  @Column({ name: 'certificate_id', type: 'uuid', nullable: true })
  certificateId: string | null;

  @ManyToOne(() => Certificate, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'certificate_id' })
  certificate?: Certificate | null;
}
