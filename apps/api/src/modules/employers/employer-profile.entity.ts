import { type District, EmployerType, INDUSTRIES, type Industry } from '@up-skills-hub/shared';
import { Column, Entity, JoinColumn, OneToOne } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { User } from '../users/user.entity';

/** SRD §9 EmployerProfile, created by the public sign-up request (FR-AUTH-05). */
@Entity('employer_profiles')
export class EmployerProfile extends BaseEntity {
  /** One profile per user: the one-to-one join adds the unique constraint. */
  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @OneToOne(() => User, (user) => user.employerProfile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @Column({ type: 'enum', enum: Object.values(EmployerType), enumName: 'employer_type' })
  type: EmployerType;

  /** Company name, or the person's full name for individuals. */
  @Column({ type: 'varchar', length: 160 })
  name: string;

  @Column({ name: 'contact_person', type: 'varchar', length: 120 })
  contactPerson: string;

  @Column({ type: 'varchar', length: 9, nullable: true })
  tin: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  website: string | null;

  @Column({ type: 'text' })
  description: string;

  /** E7: the logo's file name in storage (`company/<uuid>.<ext>`). */
  @Column({ name: 'logo_url', type: 'varchar', length: 80, nullable: true })
  logoUrl: string | null;

  @Column({ type: 'enum', enum: INDUSTRIES, enumName: 'industry', nullable: true })
  industry: Industry | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  district: District | null;

  @Column({ name: 'approved_by', type: 'uuid', nullable: true })
  approvedBy: string | null;

  @Column({ name: 'approved_at', type: 'timestamptz', nullable: true })
  approvedAt: Date | null;

  /** FR-ADM-02: who turned the request down, when and why (emailed to the applicant). */
  @Column({ name: 'rejected_by', type: 'uuid', nullable: true })
  rejectedBy: string | null;

  @Column({ name: 'rejected_at', type: 'timestamptz', nullable: true })
  rejectedAt: Date | null;

  @Column({ name: 'rejection_reason', type: 'text', nullable: true })
  rejectionReason: string | null;
}
