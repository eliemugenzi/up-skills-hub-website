import { z } from 'zod';
import { EmployerType, MemberKind } from '../auth/index.js';
import { COURSE_MODES, PAYMENT_FREQUENCIES } from '../content/index.js';
import { EnrolmentStatus } from '../registrations/index.js';

/** AD3/AD4: one program on a trainee's or intern's home. */
export const homeProgramSchema = z.object({
  enrolmentId: z.uuid(),
  slug: z.string(),
  /** The program, or the language level / exam chosen within it. */
  name: z.string(),
  internship: z.boolean(),
  mode: z.enum(COURSE_MODES).nullable(),
  status: z.enum(EnrolmentStatus),
  completedOn: z.iso.date().nullable(),
  /** The day the account was enrolled, YYYY-MM-DD (Kigali). */
  startedOn: z.iso.date(),
  durationValue: z.number().int().nullable(),
  durationUnit: z.enum(['WEEKS', 'MONTHS']).nullable(),
  /** Whole RWF; null when not set. */
  fee: z.number().int().nullable(),
  paymentFrequency: z.enum(PAYMENT_FREQUENCIES).nullable(),
  /** Internship only: the current stage (1 = first step), null until an admin sets it. */
  stage: z.number().int().nullable(),
});

export const traineeHomeResponseSchema = z.object({
  memberId: z.string(),
  kind: z.enum([MemberKind.TRAINEE, MemberKind.INTERN]),
  fullName: z.string(),
  email: z.string().nullable(),
  programs: z.array(homeProgramSchema),
  /** Interns: whether a recommendation letter came with a registration. */
  recommendationLetter: z.boolean(),
});

/** AD5: the signed-in employer's company, as approved by an admin. */
export const employerHomeResponseSchema = z.object({
  name: z.string(),
  type: z.enum([EmployerType.COMPANY, EmployerType.INDIVIDUAL]),
  contactPerson: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  website: z.string().nullable(),
  approvedAt: z.iso.datetime().nullable(),
});

export type HomeProgram = z.infer<typeof homeProgramSchema>;
export type TraineeHome = z.infer<typeof traineeHomeResponseSchema>;
export type EmployerHome = z.infer<typeof employerHomeResponseSchema>;

export { programProgress } from './program-progress.js';
