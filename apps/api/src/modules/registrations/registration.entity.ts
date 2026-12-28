import {
  COURSE_MODES,
  type CourseMode,
  EDUCATION_LEVELS,
  GENDERS,
  PAYMENT_FREQUENCIES,
  PAYMENT_METHODS,
  type PaymentFrequency,
  type PaymentMethod,
  INTERNSHIP_TRACKS,
  type InternshipTrack,
  REFERRAL_SOURCES,
  RegistrationStatus,
} from '@up-skills-hub/shared';
import { Column, Entity, Index, JoinColumn, ManyToOne, OneToMany, OneToOne } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { Program, ProgramOption } from '../programs/program.entity';
import { TraineeProfile } from '../trainees/trainee-profile.entity';
import { User } from '../users/user.entity';

/**
 * A registration from the public form (FR-CRD-05, FR-INT-03, revised): one
 * applicant, one or more choices. It is a lead in the Admin inbox
 * (FR-ADM-07) until the Admin creates the trainee or intern account from it.
 * Personal data, consent recorded (Rwanda Law N° 058/2021).
 */
@Entity('registrations')
export class Registration extends BaseEntity {
  @Index('IDX_registrations_status')
  @Column({
    type: 'enum',
    enum: Object.values(RegistrationStatus),
    enumName: 'registration_status',
    default: RegistrationStatus.NEW,
  })
  status: RegistrationStatus;

  @Column({ name: 'full_name', type: 'varchar', length: 120 })
  fullName: string;

  @Index('IDX_registrations_email')
  @Column({ type: 'varchar', length: 254 })
  email: string;

  @Column({ type: 'varchar', length: 30 })
  phone: string;

  @Column({ type: 'enum', enum: GENDERS, enumName: 'gender' })
  gender: (typeof GENDERS)[number];

  /** ISO 3166-1 alpha-2, e.g. RW. */
  @Column({ type: 'char', length: 2 })
  country: string;

  @Column({ name: 'home_address', type: 'varchar', length: 200 })
  homeAddress: string;

  @Column({ type: 'varchar', length: 160 })
  institution: string;

  @Column({ name: 'field_of_study', type: 'varchar', length: 120 })
  fieldOfStudy: string;

  @Column({
    name: 'education_level',
    type: 'enum',
    enum: EDUCATION_LEVELS,
    enumName: 'education_level',
  })
  educationLevel: (typeof EDUCATION_LEVELS)[number];

  @Column({ name: 'has_laptop', type: 'boolean' })
  hasLaptop: boolean;

  @Column({
    name: 'referral_source',
    type: 'enum',
    enum: REFERRAL_SOURCES,
    enumName: 'referral_source',
    nullable: true,
  })
  referralSource: (typeof REFERRAL_SOURCES)[number] | null;

  @Column({ type: 'text', nullable: true })
  message: string | null;

  /** True when the Academic Internship was chosen: the account becomes an intern (USH-INT-…). */
  @Column({ name: 'academic_internship', type: 'boolean' })
  academicInternship: boolean;

  /** SRD 5.1: the internship area (ICT, BM, OF); null for training and older registrations. */
  @Column({
    name: 'internship_track',
    type: 'enum',
    enum: INTERNSHIP_TRACKS,
    enumName: 'internship_track',
    nullable: true,
  })
  internshipTrack: InternshipTrack | null;

  /** When the applicant accepted that the fees are required and non-refundable. */
  @Column({ name: 'fee_terms_at', type: 'timestamptz' })
  feeTermsAt: Date;

  /** When the applicant agreed to data processing. */
  @Column({ name: 'consent_at', type: 'timestamptz' })
  consentAt: Date;

  /** Storage keys of the optional files (never public URLs). */
  @Column({ name: 'payment_proof_key', type: 'varchar', length: 300, nullable: true })
  paymentProofKey: string | null;

  @Column({ name: 'recommendation_letter_key', type: 'varchar', length: 300, nullable: true })
  recommendationLetterKey: string | null;

  /** Staff-only notes; never shown to the applicant. */
  @Column({ name: 'internal_notes', type: 'text', nullable: true })
  internalNotes: string | null;

  /** Set when the Admin creates (or links) the account; the registration is then closed. */
  @Column({ name: 'trainee_profile_id', type: 'uuid', nullable: true })
  traineeProfileId: string | null;

  @ManyToOne(() => TraineeProfile, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'trainee_profile_id' })
  traineeProfile?: TraineeProfile | null;

  @OneToMany(() => RegistrationChoice, (choice) => choice.registration, { cascade: true })
  choices?: RegistrationChoice[];

  @OneToOne(() => RegistrationPayment, (payment) => payment.registration)
  payment?: RegistrationPayment | null;
}

/**
 * The registration fee as an Admin recorded it after checking the proof
 * (MoMo receipt, cash…). One per registration. The amount is integer RWF;
 * no card or wallet data is stored, only the reference the payer was given.
 */
@Entity('registration_payments')
export class RegistrationPayment extends BaseEntity {
  /** Unique: the one-to-one link adds the constraint. */
  @Column({ name: 'registration_id', type: 'uuid' })
  registrationId: string;

  @OneToOne(() => Registration, (registration) => registration.payment, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'registration_id' })
  registration?: Registration;

  @Column({ type: 'int' })
  amount: number;

  @Column({ type: 'enum', enum: PAYMENT_METHODS, enumName: 'payment_method' })
  method: PaymentMethod;

  @Column({ type: 'varchar', length: 60, nullable: true })
  reference: string | null;

  /** The day it was paid (YYYY-MM-DD), as the Admin entered it. */
  @Column({ name: 'paid_on', type: 'date' })
  paidOn: string;

  @Column({ name: 'recorded_by_id', type: 'uuid', nullable: true })
  recordedById: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'recorded_by_id' })
  recordedBy?: User | null;
}

/**
 * One thing the applicant chose, with their preferred mode. The fee and how
 * it is paid are copied from the program at registration time.
 */
@Entity('registration_choices')
export class RegistrationChoice extends BaseEntity {
  @Index('IDX_registration_choices_registration')
  @Column({ name: 'registration_id', type: 'uuid' })
  registrationId: string;

  @ManyToOne(() => Registration, (registration) => registration.choices, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'registration_id' })
  registration?: Registration;

  @Column({ name: 'program_id', type: 'uuid' })
  programId: string;

  @ManyToOne(() => Program, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'program_id' })
  program?: Program;

  /** The language level chosen (English A1…), when the choice is one. */
  @Column({ name: 'program_option_id', type: 'uuid', nullable: true })
  programOptionId: string | null;

  @ManyToOne(() => ProgramOption, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'program_option_id' })
  programOption?: ProgramOption | null;

  /** Null for the internship. */
  @Column({ type: 'enum', enum: COURSE_MODES, enumName: 'course_mode', nullable: true })
  mode: CourseMode | null;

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

  @Column({ name: 'sort_order', type: 'int' })
  sortOrder: number;
}
