import {
  COURSE_CATEGORIES,
  COURSE_MODES,
  type ContentIcon,
  type CourseCategory,
  type CourseMode,
  PAYMENT_FREQUENCIES,
  type PaymentFrequency,
} from '@up-skills-hub/shared';
import { Column, Entity, Index, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';

export const PROGRAM_KINDS = ['TRAINING', 'INTERNSHIP'] as const;
export type ProgramKind = (typeof PROGRAM_KINDS)[number];
export const DURATION_UNITS = ['MONTHS', 'WEEKS'] as const;
export const PROGRAM_OPTIONS_KINDS = ['LEVELS', 'EXAMS'] as const;

/**
 * SRD §9 Course, revised by the client: the 41 numbered training programs and
 * the Academic Internship (FR-CRS-01, FR-ADM-03). Money is whole RWF; `fee`
 * is paid monthly or once (`paymentFrequency`). Training-only and
 * internship-only fields are null on the other kind. List fields are JSON
 * arrays, edited as a whole by the Admin.
 */
@Entity('programs')
export class Program extends BaseEntity {
  @Column({ type: 'enum', enum: PROGRAM_KINDS, enumName: 'program_kind' })
  kind: ProgramKind;

  /** Row in the Professional Course & Career Guide. */
  @Index('UQ_programs_number', { unique: true })
  @Column({ type: 'int' })
  number: number;

  @Index('UQ_programs_slug', { unique: true })
  @Column({ type: 'varchar', length: 80 })
  slug: string;

  /**
   * FR-ID-06: the code in Trainee IDs and certificate IDs (SRD 5.1), e.g. FD.
   * Null for the internship (its tracks have fixed codes) and for language
   * programs whose levels carry their own code (EN, FR).
   */
  @Index('UQ_programs_code', { unique: true, where: '"code" IS NOT NULL' })
  @Column({ type: 'varchar', length: 4, nullable: true })
  code: string | null;

  @Column({ type: 'varchar', length: 160 })
  name: string;

  @Column({ type: 'enum', enum: COURSE_CATEGORIES, enumName: 'course_category' })
  category: CourseCategory;

  @Column({ type: 'varchar', length: 40 })
  icon: ContentIcon;

  @Column({ name: 'short_description', type: 'text' })
  shortDescription: string;

  @Column({ type: 'text', nullable: true })
  overview: string | null;

  @Column({ name: 'duration_value', type: 'int', nullable: true })
  durationValue: number | null;

  @Column({
    name: 'duration_unit',
    type: 'enum',
    enum: DURATION_UNITS,
    enumName: 'duration_unit',
    nullable: true,
  })
  durationUnit: (typeof DURATION_UNITS)[number] | null;

  /** Internship only, e.g. "Based on recommendation letter". */
  @Column({ name: 'duration_note', type: 'varchar', length: 120, nullable: true })
  durationNote: string | null;

  /** Whole RWF; null while the client has not confirmed it, and for the internship. */
  @Column({ type: 'int', nullable: true })
  fee: number | null;

  @Column({
    name: 'payment_frequency',
    type: 'enum',
    enum: PAYMENT_FREQUENCIES,
    enumName: 'payment_frequency',
    nullable: true,
  })
  paymentFrequency: PaymentFrequency | null;

  /** Whether the options are language levels or exams (null when there are none). */
  @Column({
    name: 'options_kind',
    type: 'enum',
    enum: PROGRAM_OPTIONS_KINDS,
    enumName: 'program_options_kind',
    nullable: true,
  })
  optionsKind: (typeof PROGRAM_OPTIONS_KINDS)[number] | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  level: string | null;

  @Column({ type: 'enum', enum: COURSE_MODES, enumName: 'course_mode', array: true, default: [] })
  modes: CourseMode[];

  @Column({ type: 'jsonb', default: [] })
  schedule: { mode: CourseMode; days: string; time: string; location: string | null }[];

  @Column({ name: 'skills_learned', type: 'jsonb', default: [] })
  skillsLearned: string[];

  @Column({ type: 'jsonb', default: [] })
  jobs: string[];

  @Column({ type: 'jsonb', default: [] })
  tools: string[];

  @Column({ name: 'business_ideas', type: 'jsonb', default: [] })
  businessIdeas: string[];

  @Column({ type: 'jsonb', default: [] })
  requirements: string[];

  @Column({ type: 'jsonb', default: [] })
  faqs: { question: string; answer: string }[];

  @Column({ name: 'outline_pdf_url', type: 'varchar', length: 300, nullable: true })
  outlinePdfUrl: string | null;

  @Column({ name: 'image_url', type: 'varchar', length: 300, nullable: true })
  imageUrl: string | null;

  /** The outline PDF's original file name, size in bytes and upload time (AD5). */
  @Column({ name: 'outline_name', type: 'varchar', length: 200, nullable: true })
  outlineName: string | null;

  @Column({ name: 'outline_size', type: 'int', nullable: true })
  outlineSize: number | null;

  @Column({ name: 'outline_uploaded_at', type: 'timestamptz', nullable: true })
  outlineUploadedAt: Date | null;

  /** Set the first time the program is published; the slug cannot change after that. */
  @Column({ name: 'slug_locked_at', type: 'timestamptz', nullable: true })
  slugLockedAt: Date | null;

  @Column({ name: 'start_anytime', type: 'boolean', default: true })
  startAnytime: boolean;

  /** FR-CRS-03: unpublished programs never appear publicly or on the form. */
  @Column({ name: 'is_published', type: 'boolean', default: true })
  isPublished: boolean;

  /** FR-CRS-03: display order set by the Admin (the guide number by default). */
  @Column({ name: 'sort_order', type: 'int' })
  sortOrder: number;

  @OneToMany(() => ProgramOption, (option) => option.program, { cascade: true })
  options?: ProgramOption[];

  @OneToMany(() => InternshipLevel, (level) => level.program, { cascade: true })
  internshipLevels?: InternshipLevel[];
}

/** A language level (English A1…) or exam (IELTS…) that can be chosen on its own. */
@Entity('program_options')
export class ProgramOption extends BaseEntity {
  @Index('IDX_program_options_program')
  @Column({ name: 'program_id', type: 'uuid' })
  programId: string;

  @ManyToOne(() => Program, (program) => program.options, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'program_id' })
  program?: Program;

  @Index('UQ_program_options_slug', { unique: true })
  @Column({ type: 'varchar', length: 80 })
  slug: string;

  @Column({ type: 'varchar', length: 120 })
  label: string;

  /** FR-ID-06: a language level's own ID code (EN, FR); null uses the program's code. */
  @Column({ type: 'varchar', length: 4, nullable: true })
  code: string | null;

  /** Hidden options are not offered any more; past registrations keep them. */
  @Column({ type: 'boolean', default: true })
  visible: boolean;

  @Column({ name: 'sort_order', type: 'int' })
  sortOrder: number;
}

/** FR-INT-01: fees and requirements for one level of the Academic Internship. */
@Entity('internship_levels')
export class InternshipLevel extends BaseEntity {
  @Index('IDX_internship_levels_program')
  @Column({ name: 'program_id', type: 'uuid' })
  programId: string;

  @ManyToOne(() => Program, (program) => program.internshipLevels, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'program_id' })
  program?: Program;

  @Column({ type: 'varchar', length: 80 })
  level: string;

  @Column({ type: 'varchar', length: 80 })
  duration: string;

  @Column({ name: 'program_fee', type: 'int' })
  programFee: number;

  @Column({ name: 'mentorship_fee', type: 'int' })
  mentorshipFee: number;

  @Column({ type: 'text' })
  requirements: string;

  @Column({ name: 'sort_order', type: 'int' })
  sortOrder: number;
}
