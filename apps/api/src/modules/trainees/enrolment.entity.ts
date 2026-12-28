import {
  COURSE_MODES,
  type CourseMode,
  EnrolmentStatus,
  INTERNSHIP_TRACKS,
  type InternshipTrack,
} from '@up-skills-hub/shared';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { Program, ProgramOption } from '../programs/program.entity';
import { Registration } from '../registrations/registration.entity';
import { TraineeProfile } from './trainee-profile.entity';

/**
 * A program a trainee or intern follows, with how they follow it (onsite or
 * online). Created from their registration when the Admin creates the
 * account (FR-ADM-01). A trainee is enrolled at most once in each program
 * (or each language level): two partial unique indexes, because the option
 * is often empty.
 */
@Entity('enrolments')
@Index('UQ_enrolments_program', ['traineeProfileId', 'programId'], {
  unique: true,
  where: '"program_option_id" IS NULL',
})
@Index('UQ_enrolments_option', ['traineeProfileId', 'programId', 'programOptionId'], {
  unique: true,
  where: '"program_option_id" IS NOT NULL',
})
export class Enrolment extends BaseEntity {
  @Column({ name: 'trainee_profile_id', type: 'uuid' })
  traineeProfileId: string;

  @ManyToOne(() => TraineeProfile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'trainee_profile_id' })
  traineeProfile?: TraineeProfile;

  @Index('IDX_enrolments_program')
  @Column({ name: 'program_id', type: 'uuid' })
  programId: string;

  @ManyToOne(() => Program, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'program_id' })
  program?: Program;

  @Column({ name: 'program_option_id', type: 'uuid', nullable: true })
  programOptionId: string | null;

  @ManyToOne(() => ProgramOption, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'program_option_id' })
  programOption?: ProgramOption | null;

  /** Null for the internship. */
  @Column({ type: 'enum', enum: COURSE_MODES, enumName: 'course_mode', nullable: true })
  mode: CourseMode | null;

  /** SRD 5.1: the intern's area (ICT, BM, OF) for the Academic Internship; null otherwise. */
  @Column({
    name: 'internship_track',
    type: 'enum',
    enum: INTERNSHIP_TRACKS,
    enumName: 'internship_track',
    nullable: true,
  })
  internshipTrack: InternshipTrack | null;

  @Column({
    type: 'enum',
    enum: Object.values(EnrolmentStatus),
    enumName: 'enrolment_status',
    default: EnrolmentStatus.ACTIVE,
  })
  status: EnrolmentStatus;

  /** FR-ADM-01 badge: the day the trainee completed the program (Kigali date). */
  @Column({ name: 'completed_on', type: 'date', nullable: true })
  completedOn: string | null;

  /** Academic Internship only: the current step of the internship journey (1 = first). */
  @Column({ type: 'smallint', nullable: true })
  stage: number | null;

  /** T7: the day classes started (Kigali date); defaults to the day it was created. */
  @Column({
    name: 'started_on',
    type: 'date',
    default: () => "((now() AT TIME ZONE 'Africa/Kigali'))::date",
  })
  startedOn: string;

  /** T7: e.g. "Tue & Thu 09:00–12:00", set by staff. */
  @Column({ type: 'varchar', length: 120, nullable: true })
  schedule: string | null;

  /** T7: topics covered, by name from the program's "What you'll learn" list. */
  @Column({ name: 'topics_covered', type: 'text', array: true, default: () => "'{}'" })
  topicsCovered: string[];

  /** T7: the topic being taught now, if any. */
  @Column({ name: 'current_topic', type: 'varchar', length: 120, nullable: true })
  currentTopic: string | null;

  /** The registration it came from, if any. */
  @Column({ name: 'registration_id', type: 'uuid', nullable: true })
  registrationId: string | null;

  @ManyToOne(() => Registration, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'registration_id' })
  registration?: Registration | null;
}
