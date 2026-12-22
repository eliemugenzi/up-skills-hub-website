import { MemberKind } from '@up-skills-hub/shared';
import { Column, Entity, Index, JoinColumn, OneToOne } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { User } from '../users/user.entity';

/**
 * SRD §9 TraineeProfile. Holds the member ID trainees and interns log in
 * with (FR-AUTH-01). The ID is private: public profile URLs use a name slug
 * (SRD Q8). Profile fields (photo, bio, skills…) arrive with the marketplace.
 */
@Entity('trainee_profiles')
export class TraineeProfile extends BaseEntity {
  /** One profile per user: the one-to-one join adds the unique constraint. */
  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @OneToOne(() => User, (user) => user.traineeProfile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  /** USH-YYYY-NNNN for trainees, USH-INT-YYYY-NNNN for interns. */
  @Index('UQ_trainee_profiles_member_id', { unique: true })
  @Column({ name: 'member_id', type: 'varchar', length: 20 })
  memberId: string;

  @Column({ type: 'enum', enum: Object.values(MemberKind), enumName: 'member_kind' })
  kind: MemberKind;

  @Column({ name: 'full_name', type: 'varchar', length: 120 })
  fullName: string;

  /** Program or internship track shown on the first-login screen, e.g. "Frontend Development". */
  @Column({ type: 'varchar', length: 120, nullable: true })
  program: string | null;
}
