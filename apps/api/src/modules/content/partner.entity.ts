import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';

/** AD13: a partner logo in the "Trusted by" strip on Home and Services (FR-ADM-08). */
@Entity('partners')
export class Partner extends BaseEntity {
  @Column({ type: 'varchar', length: 120 })
  name: string;

  /** A web path: a file shipped with the site, or /api/content/files/… for an upload. */
  @Column({ name: 'logo_url', type: 'varchar', length: 300 })
  logoUrl: string;

  @Column({ name: 'website_url', type: 'varchar', length: 300, nullable: true })
  websiteUrl: string | null;

  @Column({ type: 'boolean', default: true })
  visible: boolean;

  @Column({ name: 'sort_order', type: 'integer' })
  sortOrder: number;
}
