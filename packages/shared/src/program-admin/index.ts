import { z } from 'zod';
import { PROGRAM_CODE_PATTERN, programCodeSchema } from '../auth/index.js';
import { INTERNSHIP_TRACKS } from '../leads/index.js';
import {
  contentIconSchema,
  courseModeSchema,
  PAYMENT_FREQUENCIES,
  programDurationSchema,
  rwfAmountSchema,
  trainingCategorySchema,
} from '../content/index.js';

/*
 * AD5 Programs (FR-ADM-03): admins add, edit, publish, reorder and duplicate
 * training programs, and edit the Academic Internship with its page content.
 * A program people registered for is never deleted (unpublish it instead),
 * and its web address (slug) is fixed once it has been published.
 */

export const PROGRAM_NAME_MAX = 160;
export const PROGRAM_SLUG_MAX = 80;
export const PROGRAM_LIST_MAX = 20;
export const PROGRAM_LINE_MAX = 300;
export const PROGRAM_FAQS_MAX = 12;
export const PROGRAM_OPTIONS_MAX = 20;
export const INTERNSHIP_LEVELS_MAX = 6;
export const INTERNSHIP_STEPS_MAX = 12;
export const INTERNSHIP_AREAS_MAX = 6;

/** Course outlines: PDF only, at most 5 MB (checked by content in the API). */
export const OUTLINE_UPLOAD = { maxBytes: 5 * 1024 * 1024, mimeType: 'application/pdf' } as const;

/** True when the first bytes are a PDF's "%PDF-" signature. */
export function isPdf(head: Uint8Array): boolean {
  return [0x25, 0x50, 0x44, 0x46, 0x2d].every((byte, index) => head[index] === byte);
}

export const programSlugSchema = z
  .string()
  .trim()
  .min(1, 'Enter the web address.')
  .max(PROGRAM_SLUG_MAX, `Use at most ${PROGRAM_SLUG_MAX} characters.`)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and single dashes.');

/** A web-address slug from a name: "Cloud & AWS (Intro)" → "cloud-aws-intro". */
/** Small words left out of a generated program code ("Microsoft Excel for Business" → MEB). */
const CODE_SKIP_WORDS = new Set(['A', 'AN', 'AND', 'FOR', 'IN', 'OF', 'ON', 'THE', 'TO', 'WITH']);

/**
 * FR-ID-06: codes to try for a program, best first: the initials of its main
 * words (Frontend Development → FD), then more letters of the first word
 * (Cloud Administration → CLA), then a fourth letter. Always 2–4 letters.
 */
export function programCodeCandidates(name: string): string[] {
  const words = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .split(/[^A-Z]+/)
    .filter((word) => word && !CODE_SKIP_WORDS.has(word));
  const [first = 'PR', ...rest] = words.length ? words : ['PROGRAM'];
  const initials = rest.map((word) => word[0]).join('');
  const bases: string[] = [];
  for (let letters = 1; letters <= first.length; letters += 1) {
    bases.push((first.slice(0, letters) + initials).slice(0, 3));
  }
  const short = bases.filter((code) => code.length >= 2);
  const base = short[0] ?? `${first}X`.slice(0, 2);
  const longer = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((letter) => base.slice(0, 3) + letter);
  return [...new Set([...short, ...longer])].filter((code) => PROGRAM_CODE_PATTERN.test(code));
}

/**
 * The first candidate nobody uses yet. The internship areas (ICT, BM, OF)
 * are always taken; pass every program's and language level's code too.
 */
export function suggestProgramCode(name: string, taken: Iterable<string>): string {
  const used = new Set<string>([...INTERNSHIP_TRACKS, ...taken]);
  const candidates = programCodeCandidates(name);
  return candidates.find((code) => !used.has(code)) ?? candidates[candidates.length - 1]!;
}

export function slugFrom(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, PROGRAM_SLUG_MAX)
    .replace(/-+$/, '');
}

const text = (max: number, empty: string) =>
  z.string().trim().min(1, empty).max(max, `Use at most ${max} characters.`);
const optionalText = (max: number) => z.string().trim().max(max, `Use at most ${max} characters.`);

/** An editable list: empty lines are dropped, not refused. */
const lines = (max = PROGRAM_LIST_MAX, each = PROGRAM_LINE_MAX) =>
  z
    .array(optionalText(each))
    .max(max, `Add at most ${max}.`)
    .transform((items) => items.filter(Boolean));

export const programOptionInputSchema = z.object({
  /** Null for a new option. */
  id: z.uuid().nullable(),
  label: text(120, 'Enter the option.'),
  /**
   * FR-ID-06: a language level's own code (EN, FR), used in the IDs of people
   * who choose it instead of the program's code. Null: the program's code.
   */
  code: programCodeSchema.nullish(),
  /** Hidden options stay on past registrations but are not offered any more. */
  visible: z.boolean(),
});
export type ProgramOptionInput = z.infer<typeof programOptionInputSchema>;

export const programInputSchema = z
  .object({
    name: text(PROGRAM_NAME_MAX, 'Enter the program name.'),
    /** Ignored once the program has been published. */
    slug: programSlugSchema,
    /**
     * FR-ID-06: the code in Trainee IDs and certificate IDs (SRD 5.1), e.g. FD.
     * Ignored once an ID uses it. Null: the API makes one from the name
     * (suggestProgramCode), unless every language level has its own code.
     */
    code: programCodeSchema.nullable(),
    category: trainingCategorySchema,
    icon: contentIconSchema,
    shortDescription: text(400, 'Enter a short description.'),
    overview: optionalText(3000),
    level: optionalText(80),
    /** Fee and duration not known yet: both are stored empty ("To be confirmed"). */
    toBeConfirmed: z.boolean(),
    fee: rwfAmountSchema.nullable(),
    paymentFrequency: z.enum(PAYMENT_FREQUENCIES),
    duration: programDurationSchema.nullable(),
    modes: z.array(courseModeSchema).min(1, 'Choose at least one mode.'),
    schedule: z
      .array(
        z.object({
          mode: courseModeSchema,
          days: optionalText(80),
          time: optionalText(80),
          location: optionalText(120),
        }),
      )
      .max(2),
    startAnytime: z.boolean(),
    skillsLearned: lines(),
    jobs: lines(),
    tools: lines(),
    businessIdeas: lines(),
    requirements: lines(),
    faqs: z
      .array(z.object({ question: optionalText(200), answer: optionalText(1000) }))
      .max(PROGRAM_FAQS_MAX)
      .transform((faqs) => faqs.filter((faq) => faq.question || faq.answer)),
    /** Language levels (English A1…) or exams (IELTS…) chosen on their own. */
    options: z
      .object({
        kind: z.enum(['LEVELS', 'EXAMS']),
        items: z.array(programOptionInputSchema).min(1, 'Add at least one option.').max(20),
      })
      .nullable(),
  })
  .superRefine((program, ctx) => {
    if (!program.toBeConfirmed) {
      if (program.fee === null) {
        ctx.addIssue({ code: 'custom', path: ['fee'], message: 'Enter the fee in RWF.' });
      }
      if (program.duration === null) {
        ctx.addIssue({ code: 'custom', path: ['duration'], message: 'Enter the duration.' });
      }
    }
    program.faqs.forEach((faq, index) => {
      if (!faq.question || !faq.answer) {
        ctx.addIssue({
          code: 'custom',
          path: ['faqs', index, faq.question ? 'answer' : 'question'],
          message: 'Fill in both the question and the answer.',
        });
      }
    });
    program.schedule.forEach((row, index) => {
      if (!program.modes.includes(row.mode)) {
        ctx.addIssue({
          code: 'custom',
          path: ['schedule', index, 'mode'],
          message: 'This mode is not offered.',
        });
      }
    });
  });
export type ProgramInput = z.input<typeof programInputSchema>;
export type ProgramInputParsed = z.output<typeof programInputSchema>;

export const adminProgramOptionSchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  label: z.string(),
  code: z.string().nullable(),
  visible: z.boolean(),
  /** Someone registered for it, so it can be hidden but not removed. */
  inUse: z.boolean(),
});

/** One row of the AD5 list. */
export const adminProgramSummarySchema = z.object({
  id: z.uuid(),
  kind: z.enum(['TRAINING', 'INTERNSHIP']),
  number: z.number().int(),
  slug: z.string(),
  /** SRD 5.1 program code; null for the internship (its tracks have fixed codes). */
  code: z.string().nullable(),
  /**
   * The codes IDs use instead when the program has none: each language
   * level's (EN, FR) or the internship areas (ICT, BM, OF). Empty otherwise.
   */
  levelCodes: z.array(z.string()),
  name: z.string(),
  category: z.string(),
  fee: z.number().int().nullable(),
  paymentFrequency: z.enum(PAYMENT_FREQUENCIES).nullable(),
  duration: programDurationSchema.nullable(),
  modes: z.array(courseModeSchema),
  published: z.boolean(),
  /** People with an enrolment in it (any status). */
  enrolled: z.number().int(),
  /** Nobody registered or enrolled: it may be deleted. */
  deletable: z.boolean(),
});
export type AdminProgramSummary = z.infer<typeof adminProgramSummarySchema>;

export const adminProgramSchema = z.object({
  id: z.uuid(),
  number: z.number().int(),
  slug: z.string(),
  /** Published at least once: the slug can no longer change. */
  slugLocked: z.boolean(),
  code: z.string().nullable(),
  /** FR-ID-06: an issued ID uses the code, so it can no longer change. */
  codeLocked: z.boolean(),
  published: z.boolean(),
  deletable: z.boolean(),
  name: z.string(),
  category: trainingCategorySchema,
  icon: contentIconSchema,
  shortDescription: z.string(),
  overview: z.string(),
  level: z.string(),
  fee: z.number().int().nullable(),
  paymentFrequency: z.enum(PAYMENT_FREQUENCIES),
  duration: programDurationSchema.nullable(),
  modes: z.array(courseModeSchema),
  schedule: z.array(
    z.object({ mode: courseModeSchema, days: z.string(), time: z.string(), location: z.string() }),
  ),
  startAnytime: z.boolean(),
  skillsLearned: z.array(z.string()),
  jobs: z.array(z.string()),
  tools: z.array(z.string()),
  businessIdeas: z.array(z.string()),
  requirements: z.array(z.string()),
  faqs: z.array(z.object({ question: z.string(), answer: z.string() })),
  options: z
    .object({ kind: z.enum(['LEVELS', 'EXAMS']), items: z.array(adminProgramOptionSchema) })
    .nullable(),
  outline: z
    .object({ url: z.string(), name: z.string(), size: z.number().int(), uploadedAt: z.string() })
    .nullable(),
  imageUrl: z.string().nullable(),
});
export type AdminProgram = z.infer<typeof adminProgramSchema>;

// Academic Internship (AD5 internship tab)

export const internshipInputSchema = z.object({
  name: text(PROGRAM_NAME_MAX, 'Enter the program name.'),
  shortDescription: text(400, 'Enter a short description.'),
  durationNote: optionalText(120),
  levels: z
    .array(
      z.object({
        level: text(80, 'Enter the level.'),
        duration: text(80, 'Enter the typical duration.'),
        programFee: rwfAmountSchema,
        mentorshipFee: rwfAmountSchema,
        requirements: text(600, 'Enter the requirements.'),
      }),
    )
    .min(1, 'Add at least one level.')
    .max(INTERNSHIP_LEVELS_MAX),
  /** The Internship page's opening line. */
  intro: text(300, 'Enter the introduction.'),
  /** How the internship works, in order; also the stages an admin moves interns through. */
  steps: z
    .array(z.object({ title: text(60, 'Enter the stage name.'), text: text(300, 'Describe it.') }))
    .min(1, 'Add at least one stage.')
    .max(INTERNSHIP_STEPS_MAX),
  /** Fields of study accepted, grouped by area. */
  areas: z
    .array(
      z.object({
        icon: contentIconSchema,
        title: text(60, 'Enter the area name.'),
        fields: lines(12, 60).refine((fields) => fields.length > 0, 'Add at least one field.'),
      }),
    )
    .min(1, 'Add at least one area.')
    .max(INTERNSHIP_AREAS_MAX),
});
export type InternshipInput = z.input<typeof internshipInputSchema>;
export type InternshipInputParsed = z.output<typeof internshipInputSchema>;

export const adminInternshipSchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  published: z.boolean(),
  name: z.string(),
  shortDescription: z.string(),
  durationNote: z.string(),
  levels: z.array(
    z.object({
      level: z.string(),
      duration: z.string(),
      programFee: z.number().int(),
      mentorshipFee: z.number().int(),
      requirements: z.string(),
    }),
  ),
  intro: z.string(),
  steps: z.array(z.object({ title: z.string(), text: z.string() })),
  areas: z.array(
    z.object({ icon: contentIconSchema, title: z.string(), fields: z.array(z.string()) }),
  ),
  /** The registration fee is a setting (read-only in AD11), shown for reference. */
  registrationFee: z.number().int(),
  /** The furthest stage any intern has reached: there must be at least this many stages. */
  highestStage: z.number().int().nullable(),
});
export type AdminInternship = z.infer<typeof adminInternshipSchema>;

// Responses

export const adminProgramListResponseSchema = z.object({
  programs: z.array(adminProgramSummarySchema),
});
export const adminProgramResponseSchema = z.object({ program: adminProgramSchema });
export const adminInternshipResponseSchema = z.object({ internship: adminInternshipSchema });
