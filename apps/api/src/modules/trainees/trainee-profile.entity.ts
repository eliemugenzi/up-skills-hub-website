import { MemberKind, type District } from '@up-skills-hub/shared';
import { Column, Entity, Index, JoinColumn, OneToOne } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { User } from '../users/user.entity';

/**
 * SRD §9 TraineeProfile. Holds the member ID trainees and interns log in
 * with (FR-AUTH-01). The ID is private: public profile URLs use a name slug
 * (SRD Q8). The public profile (T6, FR-PRF-01) shows only when it has a
 * photo, a bio and a skill and the trainee switched it on (FR-TAL-03).
 */
@Entity('trainee_profiles')
export class TraineeProfile extends BaseEntity {
  /** One profile per user: the one-to-one join adds the unique constraint. */
  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @OneToOne(() => User, (user) => user.traineeProfile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  /** SRD 5.1: USH-{YEAR}-{TRA|INT}-{CODE}-{NNNNNN}, e.g. USH-2026-TRA-FD-000500 (the first IDs had 4 digits). */
  @Index('UQ_trainee_profiles_member_id', { unique: true })
  @Column({ name: 'member_id', type: 'varchar', length: 24 })
  memberId: string;

  /** FR-ID-05: the ID issued before SRD 5.1 (USH-2026-0042, USH-INT-2026-0007); still signs in. */
  @Index('UQ_trainee_profiles_legacy_member_id', {
    unique: true,
    where: '"legacy_member_id" IS NOT NULL',
  })
  @Column({ name: 'legacy_member_id', type: 'varchar', length: 24, nullable: true })
  legacyMemberId: string | null;

  @Column({ type: 'enum', enum: Object.values(MemberKind), enumName: 'member_kind' })
  kind: MemberKind;

  @Column({ name: 'full_name', type: 'varchar', length: 120 })
  fullName: string;

  /** Program or internship track shown on the first-login screen, e.g. "Frontend Development". */
  @Column({ type: 'varchar', length: 120, nullable: true })
  program: string | null;

  /** The stored file name (talent/<name> in the bucket); views turn it into an address. */
  @Column({ name: 'photo_url', type: 'varchar', length: 300, nullable: true })
  photoUrl: string | null;

  @Column({ type: 'varchar', length: 60, nullable: true })
  headline: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  bio: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  district: District | null;

  /** The trainee's switch; the profile is public only when it is also complete. */
  @Column({ name: 'show_publicly', type: 'boolean', default: false })
  showPublicly: boolean;

  /** /talent/<slug>, set the first time the profile goes public and then fixed. */
  @Index('UQ_trainee_profiles_slug', { unique: true })
  @Column({ type: 'varchar', length: 140, nullable: true })
  slug: string | null;
}
