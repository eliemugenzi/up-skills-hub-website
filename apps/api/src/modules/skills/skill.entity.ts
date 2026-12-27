import { COURSE_CATEGORIES, type SkillCategory } from '@up-skills-hub/shared';
import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';

/**
 * AD9 Skills list: what trainees pick for their profile and employers for a
 * task. Names are unique whatever their case (a functional index in the
 * migration). Hidden skills stay on the profiles that list them but are no
 * longer offered.
 */
@Entity('skills')
export class Skill extends BaseEntity {
  @Column({ type: 'varchar', length: 60 })
  name: string;

  /** A training category: never ACADEMIC_INTERNSHIP (checked by the schema). */
  @Column({ type: 'enum', enum: COURSE_CATEGORIES, enumName: 'course_category' })
  category: SkillCategory;

  @Column({ type: 'boolean', default: true })
  visible: boolean;
}
