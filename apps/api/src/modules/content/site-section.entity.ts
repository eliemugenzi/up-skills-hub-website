import { type SiteSection } from '@up-skills-hub/shared';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { User } from '../users/user.entity';

/**
 * AD9: one editable section of the public site (FR-ADM-08), stored as JSON
 * checked by the shared section schemas. Saving publishes it at once.
 */
export const LEADERSHIP_KEY = 'LEADERSHIP';
/** The Internship page's texts, edited in AD5 with the internship program. */
export const INTERNSHIP_KEY = 'INTERNSHIP';

@Entity('site_sections')
export class SiteSectionRow extends BaseEntity {
  @Index('UQ_site_sections_key', { unique: true })
  /** An AD9 section, LEADERSHIP (the CEO's message, AD12) or INTERNSHIP (AD5). */
  @Column({ type: 'varchar', length: 20 })
  key: SiteSection | typeof LEADERSHIP_KEY | typeof INTERNSHIP_KEY;

  @Column({ type: 'jsonb' })
  value: Record<string, unknown>;

  /** The admin who last published it; null for the starting content. */
  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'updated_by_id' })
  updatedBy: User | null;

  @Column({ name: 'updated_by_id', type: 'uuid', nullable: true })
  updatedById: string | null;
}
