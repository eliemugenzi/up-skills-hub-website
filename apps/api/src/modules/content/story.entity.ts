import { type StoryType } from '@up-skills-hub/shared';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { User } from '../users/user.entity';

/**
 * AD12: a testimonial or internship story (FR-STR-01, FR-STR-02). Shown only
 * when visible and the person's consent is recorded.
 */
@Entity('stories')
export class Story extends BaseEntity {
  @Column({ type: 'varchar', length: 20 })
  type: StoryType;

  @Column({ type: 'varchar', length: 120 })
  name: string;

  /** The program's name as text, so the story stays right if the program changes. */
  @Column({ type: 'varchar', length: 120 })
  program: string;

  @Column({ name: 'current_role', type: 'varchar', length: 120, nullable: true })
  currentRole: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  cohort: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  tag: string | null;

  @Column({ type: 'varchar', length: 300 })
  quote: string;

  @Column({ name: 'photo_url', type: 'varchar', length: 300, nullable: true })
  photoUrl: string | null;

  /** The square testimonial graphic (DESIGN.md §7). */
  @Column({ name: 'image_url', type: 'varchar', length: 300, nullable: true })
  imageUrl: string | null;

  @Column({ type: 'boolean', default: false })
  featured: boolean;

  @Column({ type: 'boolean', default: false })
  visible: boolean;

  @Column({ name: 'sort_order', type: 'integer' })
  sortOrder: number;

  @Column({ name: 'consent_at', type: 'timestamptz', nullable: true })
  consentAt: Date | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'consent_by_id' })
  consentBy: User | null;

  @Column({ name: 'consent_by_id', type: 'uuid', nullable: true })
  consentById: string | null;
}
