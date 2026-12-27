import { Column, Entity, Index, JoinColumn, JoinTable, ManyToMany, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { Skill } from '../skills/skill.entity';
import { TraineeProfile } from './trainee-profile.entity';

/** A portfolio project on a trainee's profile (FR-PRF-01, FR-TRN-03). */
@Entity('portfolio_projects')
@Index('IDX_portfolio_projects_profile_order', ['traineeProfileId', 'sortOrder'])
export class PortfolioProject extends BaseEntity {
  @Column({ name: 'trainee_profile_id', type: 'uuid' })
  traineeProfileId: string;

  @ManyToOne(() => TraineeProfile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'trainee_profile_id' })
  traineeProfile?: TraineeProfile;

  @Column({ type: 'varchar', length: 80 })
  title: string;

  @Column({ type: 'varchar', length: 300 })
  description: string;

  @Column({ type: 'varchar', length: 300, nullable: true })
  link: string | null;

  /** Stored file names (talent/<name>), in order; the first is the cover. */
  @Column({ name: 'image_urls', type: 'varchar', length: 300, array: true, default: () => "'{}'" })
  imageUrls: string[];

  @Column({ name: 'sort_order', type: 'integer' })
  sortOrder: number;

  @ManyToMany(() => Skill)
  @JoinTable({
    name: 'portfolio_project_skills',
    joinColumn: { name: 'project_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'skill_id', referencedColumnName: 'id' },
  })
  technologies?: Skill[];
}
