import { z } from 'zod';
import { AdminUserStatus, ADMIN_NAME_MAX } from '../admin-users/index.js';
import { emailSchema, MemberKind, PROGRAM_CODE_PATTERN } from '../auth/index.js';
import { INTERNSHIP_TRACKS } from '../leads/index.js';

/*
 * SRD 5.2 and FR-ADM-14: trainers and trainer assignment. A trainer is a
 * staff account (role TRAINER) that teaches programs and mentors internship
 * areas. Every enrolment (one program, or an intern's area) has at most one
 * trainer; none means Unassigned, a temporary state the Admin is asked to fix.
 */

/**
 * What a trainer teaches: a program (all of it), one language of a program
 * whose levels have their own code (English & French A1–A2, EN only), or an
 * internship area.
 */
export const trainerSubjectSchema = z
  .object({
    programId: z.uuid().nullable(),
    /** A language level's code (EN, FR) when the program's levels have codes. */
    levelCode: z.string().regex(PROGRAM_CODE_PATTERN).nullable(),
    track: z.enum(INTERNSHIP_TRACKS).nullable(),
  })
  .refine((subject) => Boolean(subject.programId) !== Boolean(subject.track), {
    message: 'Choose a program or an internship area.',
  })
  .refine((subject) => !(subject.track && subject.levelCode), {
    message: 'Internship areas have no language level.',
  });
export type TrainerSubject = z.infer<typeof trainerSubjectSchema>;

/** A subject as shown: "Frontend Development (FD)", "English & French A1–A2 · EN", "ICT". */
export const trainerSubjectViewSchema = z.object({
  programId: z.uuid().nullable(),
  levelCode: z.string().nullable(),
  track: z.enum(INTERNSHIP_TRACKS).nullable(),
  /** Null for internship areas: their names come from the web app's messages. */
  programName: z.string().nullable(),
  /** The code in IDs: the program's, the level's or the area's. */
  code: z.string().nullable(),
});
export type TrainerSubjectView = z.infer<typeof trainerSubjectViewSchema>;

export const trainerSubjectsResponseSchema = z.object({
  subjects: z.array(trainerSubjectViewSchema),
});

/** The key two subjects are compared by, e.g. "P:<uuid>:EN" or "T:ICT". */
export function trainerSubjectKey(subject: {
  programId: string | null;
  levelCode: string | null;
  track: string | null;
}): string {
  return subject.track
    ? `T:${subject.track}`
    : `P:${subject.programId ?? ''}${subject.levelCode ? `:${subject.levelCode}` : ''}`;
}

const subjectsSchema = z
  .array(trainerSubjectSchema)
  .min(1, 'Choose at least one program or internship area.')
  .max(60)
  .refine(
    (subjects) => new Set(subjects.map(trainerSubjectKey)).size === subjects.length,
    'Each program or area can be chosen once.',
  );

const trainerNameSchema = z
  .string()
  .trim()
  .min(2, 'Enter their full name.')
  .max(ADMIN_NAME_MAX, `Use at most ${ADMIN_NAME_MAX} characters.`);

export const trainerSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.string(),
  status: z.enum([AdminUserStatus.ACTIVE, AdminUserStatus.INVITED, AdminUserStatus.DEACTIVATED]),
  subjects: z.array(trainerSubjectViewSchema),
  /** People in active enrolments assigned to them (shown when choosing a trainer, Q20). */
  activeCount: z.number().int(),
  lastLoginAt: z.iso.datetime({ offset: true }).nullable(),
  createdAt: z.iso.datetime({ offset: true }),
});
export type Trainer = z.infer<typeof trainerSchema>;

export const trainerListResponseSchema = z.object({ trainers: z.array(trainerSchema) });
export type TrainerListResponse = z.infer<typeof trainerListResponseSchema>;

/** AD11 Invite staff → Trainer. The API emails a temporary password. */
export const inviteTrainerSchema = z.object({
  name: trainerNameSchema,
  email: emailSchema,
  subjects: subjectsSchema,
});
export type InviteTrainerInput = z.input<typeof inviteTrainerSchema>;

export const updateTrainerSchema = z.object({
  name: trainerNameSchema,
  subjects: subjectsSchema,
});
export type UpdateTrainerInput = z.input<typeof updateTrainerSchema>;

/**
 * After an invite, an edit or a reactivation: Unassigned people in the
 * trainer's programs and areas are given to them (the Admin's choice).
 */
export const trainerSavedResponseSchema = z.object({
  trainer: trainerSchema,
  assigned: z.number().int(),
});
export type TrainerSavedResponse = z.infer<typeof trainerSavedResponseSchema>;

/** FR-TRA-08: their people become Unassigned; the Admin is asked to reassign them. */
export const trainerDeactivatedResponseSchema = z.object({
  trainer: trainerSchema,
  unassigned: z.number().int(),
});
export type TrainerDeactivatedResponse = z.infer<typeof trainerDeactivatedResponseSchema>;

// ── Assignment ──────────────────────────────────────────────────────────

export const TRAINER_ASSIGNMENT_SOURCES = ['SUGGESTED', 'MANUAL', 'BULK', 'AUTO'] as const;
export type TrainerAssignmentSource = (typeof TRAINER_ASSIGNMENT_SOURCES)[number];

export const trainerRefSchema = z.object({ id: z.uuid(), name: z.string() });

export const assignmentHistoryEntrySchema = z.object({
  at: z.iso.datetime({ offset: true }),
  /** Names; null means Unassigned. */
  from: z.string().nullable(),
  to: z.string().nullable(),
  /** The admin who made the change; null for the system (a deactivation). */
  by: z.string().nullable(),
  reason: z.string().nullable(),
  source: z.enum(TRAINER_ASSIGNMENT_SOURCES).nullable(),
});
export type AssignmentHistoryEntry = z.infer<typeof assignmentHistoryEntrySchema>;

/** One program (or the intern's area) of a person, with its trainer. */
export const trainerAssignmentViewSchema = z.object({
  enrolmentId: z.uuid(),
  programId: z.uuid(),
  programName: z.string(),
  optionLabel: z.string().nullable(),
  internshipTrack: z.enum(INTERNSHIP_TRACKS).nullable(),
  /** The code in IDs for this enrolment: FD, EN, ICT… */
  code: z.string().nullable(),
  trainer: trainerRefSchema.nullable(),
  history: z.array(assignmentHistoryEntrySchema),
});
export type TrainerAssignmentView = z.infer<typeof trainerAssignmentViewSchema>;

/** A trainee-list cell: their trainer for one enrolment. */
export const assignmentSummarySchema = z.object({
  enrolmentId: z.uuid(),
  programId: z.uuid(),
  programName: z.string(),
  code: z.string().nullable(),
  trainer: trainerRefSchema.nullable(),
});
export type AssignmentSummary = z.infer<typeof assignmentSummarySchema>;

/**
 * FR-TRA-05: change the trainer of one person's program, or of several
 * people in the same program (bulk). Null = Unassigned. A reason is required.
 */
export const changeTrainerSchema = z.object({
  enrolmentIds: z.array(z.uuid()).min(1, 'Choose who to change.').max(200),
  trainerId: z.uuid().nullable(),
  reason: z.string().trim().min(1, 'Give a reason for the change.').max(300),
});
export type ChangeTrainerInput = z.input<typeof changeTrainerSchema>;

export const changeTrainerResponseSchema = z.object({
  /** Enrolments whose trainer actually changed (the rest already had them). */
  changed: z.number().int(),
});

/** A trainer to choose from, with how busy they are (Q20). */
export const trainerChoiceSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  activeCount: z.number().int(),
  /** They teach this program or area. Other trainers can still be picked. */
  teaches: z.boolean(),
});
export type TrainerChoice = z.infer<typeof trainerChoiceSchema>;

/**
 * FR-TRA-02: for each program of a registration (or the intern's area), the
 * suggested trainer and the active trainers to pick from instead.
 */
export const trainerPlanItemSchema = z.object({
  programId: z.uuid(),
  programName: z.string(),
  optionLabel: z.string().nullable(),
  internshipTrack: z.enum(INTERNSHIP_TRACKS).nullable(),
  code: z.string().nullable(),
  suggestedTrainerId: z.uuid().nullable(),
  trainers: z.array(trainerChoiceSchema),
});
export type TrainerPlanItem = z.infer<typeof trainerPlanItemSchema>;

/** The Admin's choice per program when creating the account; omitted = the suggestion. */
export const trainerPickSchema = z.object({
  programId: z.uuid(),
  trainerId: z.uuid().nullable(),
});
export type TrainerPick = z.infer<typeof trainerPickSchema>;

// ── Trainer area (/trainer) ─────────────────────────────────────────────

/** TR2: someone assigned to the signed-in trainer (FR-TRA-09: no contact details). */
export const trainerPersonSchema = z.object({
  enrolmentId: z.uuid(),
  fullName: z.string(),
  memberId: z.string(),
  kind: z.enum(MemberKind),
  programName: z.string(),
  optionLabel: z.string().nullable(),
  internshipTrack: z.enum(INTERNSHIP_TRACKS).nullable(),
  code: z.string().nullable(),
  /** Set once the program is completed (the badge). */
  startedOn: z.iso.date().nullable(),
  completedOn: z.iso.date().nullable(),
  assignedAt: z.iso.datetime({ offset: true }),
});
export type TrainerPerson = z.infer<typeof trainerPersonSchema>;

export const trainerPeopleResponseSchema = z.object({
  people: z.array(trainerPersonSchema),
});
export type TrainerPeopleResponse = z.infer<typeof trainerPeopleResponseSchema>;

/** The signed-in trainer: what they teach. Name and password are changed like other staff. */
export const trainerMeSchema = z.object({
  name: z.string(),
  email: z.string(),
  subjects: z.array(trainerSubjectViewSchema),
  activeCount: z.number().int(),
});
export type TrainerMe = z.infer<typeof trainerMeSchema>;
