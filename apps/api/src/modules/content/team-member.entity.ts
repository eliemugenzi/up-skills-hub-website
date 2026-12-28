import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { User } from '../users/user.entity';

/** AD9: a person in "Meet our team" on About Us (FR-ABT-01). */
@Entity('team_members')
export class TeamMember extends BaseEntity {
  @Column({ type: 'varchar', length: 120 })
  name: string;

  @Column({ type: 'varchar', length: 120 })
  role: string;

  @Column({ name: 'linkedin_url', type: 'varchar', length: 300, nullable: true })
  linkedinUrl: string | null;

  /** Staff only: where "Message mentor" on I2 writes to. Never public. */
  @Column({ type: 'varchar', length: 254, nullable: true })
  email: string | null;

  /** /api/content/files/team/…, or null to show initials. */
  @Column({ name: 'photo_url', type: 'varchar', length: 300, nullable: true })
  photoUrl: string | null;

  @Column({ type: 'boolean', default: true })
  visible: boolean;

  @Column({ name: 'sort_order', type: 'integer' })
  sortOrder: number;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'updated_by_id' })
  updatedBy: User | null;

  @Column({ name: 'updated_by_id', type: 'uuid', nullable: true })
  updatedById: string | null;
}
