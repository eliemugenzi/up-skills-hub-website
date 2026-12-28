import { INTERNSHIP_TRACKS, type InternshipTrack } from '@up-skills-hub/shared';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { Program } from '../programs/program.entity';
import { User } from '../users/user.entity';

/**
 * SRD 5.2: what a trainer teaches. Either a program (levelCode null: all of
 * it; EN: only the English levels of a language program) or an internship
 * area. Unique per trainer (UQ_trainer_subjects, NULLS NOT DISTINCT).
 */
@Entity('trainer_subjects')
export class TrainerSubject extends BaseEntity {
  @Column({ name: 'trainer_id', type: 'uuid' })
  trainerId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'trainer_id' })
  trainer?: User;

  @Index('IDX_trainer_subjects_program')
  @Column({ name: 'program_id', type: 'uuid', nullable: true })
  programId: string | null;

  @ManyToOne(() => Program, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'program_id' })
  program?: Program | null;

  @Column({ name: 'level_code', type: 'varchar', length: 4, nullable: true })
  levelCode: string | null;

  @Column({
    name: 'internship_track',
    type: 'enum',
    enum: INTERNSHIP_TRACKS,
    enumName: 'internship_track',
    nullable: true,
  })
  internshipTrack: InternshipTrack | null;
}
