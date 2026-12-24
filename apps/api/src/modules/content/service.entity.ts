import { type ContentIcon } from '@up-skills-hub/shared';
import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';

/**
 * AD13 (FR-SRV-01, FR-ADM-08): one of the six services on the Services page.
 * The slug never changes: it is in links (/services?request=it-support)
 * and in AD10 service requests.
 */
@Entity('services')
export class SiteService extends BaseEntity {
  @Index('UQ_services_slug', { unique: true })
  @Column({ type: 'varchar', length: 80 })
  slug: string;

  @Column({ type: 'varchar', length: 80 })
  name: string;

  /** One of CONTENT_ICONS, checked by the API (text, so new icons need no migration). */
  @Column({ type: 'varchar', length: 40 })
  icon: ContentIcon;

  @Column({ type: 'varchar', length: 200 })
  summary: string;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  benefits: string[];

  /** A web path: a file shipped with the site, or /api/content/files/… for an upload. */
  @Column({ name: 'image_url', type: 'varchar', length: 300, nullable: true })
  imageUrl: string | null;

  @Column({ type: 'boolean', default: true })
  visible: boolean;

  @Column({ name: 'sort_order', type: 'integer' })
  sortOrder: number;
}
