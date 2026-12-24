import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';

/** AD12: a project built by trainees (FR-STR-03). */
@Entity('success_projects')
export class SuccessProjectRow extends BaseEntity {
  @Column({ type: 'varchar', length: 120 })
  title: string;

  @Column({ type: 'varchar', length: 600 })
  description: string;

  @Column({ name: 'image_url', type: 'varchar', length: 300, nullable: true })
  imageUrl: string | null;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  technologies: string[];

  /** Names only until public trainee profiles exist (Phase 3). */
  @Column({ type: 'jsonb', default: () => "'[]'" })
  trainees: string[];

  @Column({ name: 'live_url', type: 'varchar', length: 300, nullable: true })
  liveUrl: string | null;

  @Column({ type: 'boolean', default: true })
  visible: boolean;

  @Column({ name: 'sort_order', type: 'integer' })
  sortOrder: number;
}
