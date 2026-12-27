import { SkillLevel } from '@up-skills-hub/shared';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { Skill } from '../skills/skill.entity';
import { TraineeProfile } from './trainee-profile.entity';

/** A skill on a trainee's profile, with their level (FR-PRF-01, FR-TRN-02). */
@Entity('trainee_skills')
@Index('UQ_trainee_skills_profile_skill', ['traineeProfileId', 'skillId'], { unique: true })
export class TraineeSkill extends BaseEntity {
  @Column({ name: 'trainee_profile_id', type: 'uuid' })
  traineeProfileId: string;

  @ManyToOne(() => TraineeProfile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'trainee_profile_id' })
  traineeProfile?: TraineeProfile;

  @Index('IDX_trainee_skills_skill')
  @Column({ name: 'skill_id', type: 'uuid' })
  skillId: string;

  @ManyToOne(() => Skill, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'skill_id' })
  skill?: Skill;

  @Column({ type: 'enum', enum: Object.values(SkillLevel), enumName: 'skill_level' })
  level: SkillLevel;

  @Column({ name: 'sort_order', type: 'integer' })
  sortOrder: number;
}
