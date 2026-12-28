import { z } from 'zod';

/**
 * Public, admin-managed content (SRD §2.1, FR-ADM-03 and FR-ADM-08). These
 * schemas describe what the public pages read. The API will return exactly
 * these shapes; until it does, the web app serves typed sample data.
 */

/**
 * Icons that admin-managed content may use (stored by key). The web app maps
 * each key to a Lucide icon, so only this approved set is ever bundled.
 */
export const CONTENT_ICONS = [
  'award',
  'bar-chart',
  'briefcase',
  'building',
  'calculator',
  'cloud',
  'code',
  'compass',
  'cpu',
  'file-spreadsheet',
  'folder-check',
  'folder-kanban',
  'globe',
  'graduation-cap',
  'handshake',
  'languages',
  'laptop',
  'layers',
  'layout',
  'lightbulb',
  'megaphone',
  'palette',
  'pen-tool',
  'rocket',
  'server',
  'shield-check',
  'smartphone',
  'target',
  'trending-up',
  'users',
  'wrench',
] as const;
export const contentIconSchema = z.enum(CONTENT_ICONS);
export type ContentIcon = z.infer<typeof contentIconSchema>;

/** Money is whole Rwandan francs (SRD §2.4). */
export const rwfAmountSchema = z.number().int().nonnegative();

export const COURSE_MODES = ['ONLINE', 'ONSITE'] as const;
export const courseModeSchema = z.enum(COURSE_MODES);
export type CourseMode = z.infer<typeof courseModeSchema>;

/**
 * Program categories, in the order of the Programs page tabs (P2). The last
 * one holds only the Academic Internship & Mentorship Program.
 */
export const COURSE_CATEGORIES = [
  'SOFTWARE_DEVELOPMENT',
  'CLOUD_DEVOPS',
  'CYBERSECURITY',
  'AI_DATA',
  'BUSINESS_MARKETING',
  'DESIGN_MEDIA',
  'OFFICE_PROFESSIONAL',
  'ACCOUNTING_FINANCE',
  'LANGUAGES_EXAMS',
  'ACADEMIC_INTERNSHIP',
] as const;
export const courseCategorySchema = z.enum(COURSE_CATEGORIES);
export type CourseCategory = z.infer<typeof courseCategorySchema>;

/** Categories of the numbered training programs (every category but the internship). */
export const trainingCategorySchema = courseCategorySchema.exclude(['ACADEMIC_INTERNSHIP']);
export type TrainingCategory = z.infer<typeof trainingCategorySchema>;

/** A program length, e.g. 5 months or 6 weeks. */
export const programDurationSchema = z.object({
  value: z.number().int().positive(),
  unit: z.enum(['MONTHS', 'WEEKS']),
});
export type ProgramDuration = z.infer<typeof programDurationSchema>;

/**
 * Levels (English A1, French B2…) or exams (IELTS, DELF…) a language program
 * covers. Each item has its own slug so the registration form can offer it.
 */
export const programOptionsSchema = z.object({
  kind: z.enum(['LEVELS', 'EXAMS']),
  items: z
    .array(
      z.object({
        slug: z.string().regex(/^[a-z0-9-]+$/),
        label: z.string(),
        /** SRD 5.1: a language level's own ID code (EN, FR). */
        code: z.string().nullish(),
      }),
    )
    .min(1),
});
export type ProgramOptions = z.infer<typeof programOptionsSchema>;

/**
 * How a program's fee is paid: every month of the program, or once.
 * Exam preparation programs are paid once; every other program monthly
 * (client rule, see isExamPreparation).
 */
export const PAYMENT_FREQUENCIES = ['MONTHLY', 'ONCE'] as const;
export const paymentFrequencySchema = z.enum(PAYMENT_FREQUENCIES);
export type PaymentFrequency = z.infer<typeof paymentFrequencySchema>;

/** Exam preparation programs (English, French, CPA…), recognised by name. */
export function isExamPreparation(program: { name: string }): boolean {
  return /\bexam(ination)? preparation\b/i.test(program.name);
}

/**
 * A numbered training program (FR-CRS-01, FR-CRD-02, DESIGN.md §7–8).
 * `number` is its row in the Professional Course & Career Guide and sets the
 * default order. `fee` is paid each month or once (`paymentFrequency`).
 * `fee` and `duration` are null only while the client
 * has not confirmed them (see PROGRAMS_TO_BE_CONFIRMED).
 */
export const courseSchema = z.object({
  kind: z.literal('TRAINING'),
  number: z.number().int().positive(),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  /** SRD 5.1 program code used in Trainee and certificate IDs (FD…). */
  code: z.string().nullish(),
  name: z.string(),
  category: trainingCategorySchema,
  icon: contentIconSchema,
  shortDescription: z.string(),
  overview: z.string(),
  skillsLearned: z.array(z.string()),
  /** Jobs the program prepares you for. */
  jobs: z.array(z.string()),
  /** Main tools used at work. */
  tools: z.array(z.string()),
  /** How you can start your own business with these skills. */
  businessIdeas: z.array(z.string()),
  duration: programDurationSchema.nullable(),
  fee: rwfAmountSchema.nullable(),
  paymentFrequency: paymentFrequencySchema,
  options: programOptionsSchema.nullable(),
  level: z.string(),
  modes: z.array(courseModeSchema).min(1),
  schedule: z.array(
    z.object({
      mode: courseModeSchema,
      days: z.string(),
      time: z.string(),
      location: z.string().nullable(),
    }),
  ),
  requirements: z.array(z.string()),
  faqs: z.array(z.object({ question: z.string(), answer: z.string() })),
  outlinePdfUrl: z.string().nullable(),
  imageUrl: z.string().nullable(),
  startAnytime: z.boolean(),
});
export type Course = z.infer<typeof courseSchema>;

/** Fees for one internship level, in whole RWF (FR-INT-01). */
export const internshipLevelSchema = z.object({
  level: z.string(),
  duration: z.string(),
  programFee: rwfAmountSchema,
  mentorshipFee: rwfAmountSchema,
  requirements: z.string(),
});
export type InternshipLevel = z.infer<typeof internshipLevelSchema>;

/**
 * The Academic Internship & Mentorship Program as a catalogue entry. It has
 * no monthly fee: the program is free and each level pays a mentorship and
 * certificate fee. Its details page is /internship.
 */
export const internshipProgramSchema = z.object({
  kind: z.literal('INTERNSHIP'),
  number: z.number().int().positive(),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string(),
  category: z.literal('ACADEMIC_INTERNSHIP'),
  icon: contentIconSchema,
  shortDescription: z.string(),
  /** E.g. "Based on recommendation letter". */
  durationNote: z.string(),
  levels: z.array(internshipLevelSchema).min(1),
});
export type InternshipProgram = z.infer<typeof internshipProgramSchema>;

export const programSchema = z.discriminatedUnion('kind', [courseSchema, internshipProgramSchema]);
export type Program = z.infer<typeof programSchema>;

/** The guide lists 41 numbered training programs plus the internship. */
export const TRAINING_PROGRAM_COUNT = 41;

/** Programs whose fee and duration the client has still to confirm. Both must be null. */
export const PROGRAMS_TO_BE_CONFIRMED: readonly string[] = ['cpa-examination-preparation'];

/**
 * The whole catalogue. Parsing fails (and so does the web build, which
 * renders every program page) when the guide's shape is broken: not exactly
 * 41 training programs and one internship, a repeated number, slug or
 * option slug, or a missing fee or duration on a confirmed program.
 */
export const programCatalogueSchema = z.array(programSchema).superRefine((programs, ctx) => {
  const training = programs.filter((p) => p.kind === 'TRAINING');
  const internships = programs.filter((p) => p.kind === 'INTERNSHIP');
  if (training.length !== TRAINING_PROGRAM_COUNT) {
    ctx.addIssue({
      code: 'custom',
      message: `Expected ${TRAINING_PROGRAM_COUNT} training programs, found ${training.length}`,
    });
  }
  if (internships.length !== 1) {
    ctx.addIssue({
      code: 'custom',
      message: `Expected 1 internship program, found ${internships.length}`,
    });
  }

  const repeated = (values: (string | number)[]) => [
    ...new Set(values.filter((value, index) => values.indexOf(value) !== index)),
  ];
  for (const number of repeated(programs.map((p) => p.number))) {
    ctx.addIssue({ code: 'custom', message: `Program number ${number} is used more than once` });
  }
  const slugs = [
    ...programs.map((p) => p.slug),
    ...training.flatMap((p) => p.options?.items.map((item) => item.slug) ?? []),
  ];
  for (const slug of repeated(slugs)) {
    ctx.addIssue({ code: 'custom', message: `Slug "${slug}" is used more than once` });
  }

  for (const program of training) {
    const unconfirmed = PROGRAMS_TO_BE_CONFIRMED.includes(program.slug);
    const expected = isExamPreparation(program) ? 'ONCE' : 'MONTHLY';
    if (program.paymentFrequency !== expected) {
      ctx.addIssue({
        code: 'custom',
        path: [programs.indexOf(program), 'paymentFrequency'],
        message: `${program.name}: must be paid ${expected === 'ONCE' ? 'once' : 'monthly'}`,
      });
    }
    for (const field of ['fee', 'duration'] as const) {
      const missing = program[field] === null;
      if (missing !== unconfirmed) {
        ctx.addIssue({
          code: 'custom',
          path: [programs.indexOf(program), field],
          message: unconfirmed
            ? `${program.name}: ${field} must stay empty until the client confirms it`
            : `${program.name}: ${field} is missing`,
        });
      }
    }
  }
});

/**
 * What the whole program costs: a one-time fee as it is, or the monthly fee
 * times the number of months. Monthly programs counted in weeks, and
 * programs whose fee is not confirmed, have no total.
 */
export function estimatedTotal(
  course: Pick<Course, 'fee' | 'paymentFrequency' | 'duration'>,
): number | null {
  if (course.fee === null) return null;
  if (course.paymentFrequency === 'ONCE') return course.fee;
  if (course.duration?.unit !== 'MONTHS') return null;
  return course.fee * course.duration.value;
}

/** GET /api/programs: the published catalogue in display order (FR-CRS-01, FR-CRS-03). */
export const programListResponseSchema = z.object({ programs: z.array(programSchema) });
export type ProgramListResponse = z.infer<typeof programListResponseSchema>;

/** GET /api/programs/:slug. */
export const programResponseSchema = z.object({ program: programSchema });
export type ProgramResponse = z.infer<typeof programResponseSchema>;

/**
 * Registration details shown on the Programs page and the registration form
 * (P2, P4): the one-off registration fee and where to pay it.
 */
export const enrolmentInfoSchema = z.object({
  registrationFee: rwfAmountSchema,
  mobileMoney: z.object({ code: z.string(), name: z.string() }),
  /** Short name of the onsite area, e.g. "Remera". */
  area: z.string(),
  /** Onsite campus, e.g. "Remera, KG 173 Street". */
  campus: z.string(),
  /** Where applicants bring documents, e.g. "our office in Remera, near Grand Legacy Hotel". */
  office: z.string(),
});
export type EnrolmentInfo = z.infer<typeof enrolmentInfoSchema>;

/** FR-SRV-01. */
export const serviceSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string(),
  icon: contentIconSchema,
  summary: z.string(),
  description: z.string(),
  benefits: z.array(z.string()),
  imageUrl: z.string().nullable(),
  sortOrder: z.number().int(),
});
export type Service = z.infer<typeof serviceSchema>;

/** FR-HOME-06, FR-STR-02. `internship` entries are intern experiences. */
export const testimonialSchema = z.object({
  id: z.string(),
  type: z.enum(['TESTIMONIAL', 'INTERNSHIP']),
  name: z.string(),
  course: z.string(),
  currentRole: z.string().nullable(),
  quote: z.string(),
  photoUrl: z.string().nullable(),
  /** Optional cohort label on designed testimonial cards, e.g. "Cohort 2026". */
  cohort: z.string().nullable().optional(),
  /** Optional short track label on the testimonial graphic, e.g. "Data & BI". */
  tag: z.string().nullable().optional(),
  /** DESIGN.md §7: the square testimonial graphic designed by the trainee or intern. */
  imageUrl: z.string().nullable().optional(),
  featured: z.boolean(),
});
export type Testimonial = z.infer<typeof testimonialSchema>;

/**
 * FR-STR-02 (client feedback): the CEO's message that opens the Success
 * Stories page. Admin-editable like the other testimonials.
 */
export const leadershipTestimonialSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** e.g. "Founder & CEO, Up Skills Hub". */
  role: z.string(),
  quote: z.string(),
  photoUrl: z.string().nullable(),
});
export type LeadershipTestimonial = z.infer<typeof leadershipTestimonialSchema>;

/** Partner organisations shown as a logo strip (P7 "Trusted by", Home). Admin-editable. */
export const partnerSchema = z.object({
  id: z.string(),
  name: z.string(),
  logoUrl: z.string(),
  websiteUrl: z.string().url().nullable(),
});
export type Partner = z.infer<typeof partnerSchema>;

/** FR-STR-03. Trainee names link to their public profile when they have one. */
export const successProjectSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  imageUrl: z.string().nullable(),
  technologies: z.array(z.string()),
  trainees: z.array(z.object({ name: z.string(), profileSlug: z.string().nullable() })),
  liveUrl: z.string().nullable(),
});
export type SuccessProject = z.infer<typeof successProjectSchema>;

const iconTextSchema = z.object({ icon: contentIconSchema, title: z.string(), text: z.string() });

/** Editable site text, figures and contact details (FR-ADM-08). */
export const siteContentSchema = z.object({
  hero: z.object({
    overline: z.string(),
    headline: z.string(),
    /** The part of the headline highlighted in yellow; must occur in `headline`. */
    highlight: z.string(),
    subtext: z.string(),
    imageUrl: z.string().nullable(),
    imageAlt: z.string(),
  }),
  intro: z.object({ heading: z.string(), pillars: z.array(iconTextSchema) }),
  achievements: z.array(
    z.object({
      icon: contentIconSchema,
      value: z.string(),
      label: z.string(),
      /** Optional one-line context under the label, e.g. "Trained across our programs". */
      description: z.string().optional(),
    }),
  ),
  /**
   * P5 Academic Internship & Mentorship (FR-INT-01, FR-INT-02). The level fees
   * live in the program catalogue (InternshipProgram).
   */
  internship: z.object({
    intro: z.string(),
    /** One-off fee that issues the Intern ID. */
    registrationFee: rwfAmountSchema,
    /** Interns can start at any time rather than in fixed intakes. */
    flexibleIntake: z.boolean(),
    /** How the internship works, in order (registration to certificate). */
    steps: z.array(z.object({ title: z.string(), text: z.string() })),
    benefits: z.array(iconTextSchema),
    /** Fields of study accepted, grouped by area. */
    areas: z.array(
      z.object({ icon: contentIconSchema, title: z.string(), fields: z.array(z.string()) }),
    ),
    /** The approach, e.g. Learn → Build → Get mentored → Complete your project → Grow. */
    journey: z.array(z.string()),
    imageUrl: z.string().nullable(),
    imageAlt: z.string(),
  }),
  about: z.object({
    /** Paragraphs of the About intro; text between ** and ** is shown in bold. */
    intro: z.array(z.string().min(1)).min(1),
    imageUrl: z.string().nullable(),
    imageAlt: z.string(),
    mission: z.string(),
    vision: z.string(),
    approach: z.array(z.object({ title: z.string(), text: z.string() })),
  }),
  contact: z.object({
    phone: z.string(),
    email: z.email(),
    address: z.string(),
    openingHours: z.string(),
    /** Search text for the embedded map, e.g. "Kigali Heights, KG 7 Ave, Kigali". */
    mapQuery: z.string(),
    /** Short area name for headings and the map pin, e.g. "Remera, Kigali". */
    area: z.string().optional(),
    whatsapp: z.string().nullable(),
  }),
  social: z.array(
    z.object({
      network: z.enum(['LINKEDIN', 'INSTAGRAM', 'YOUTUBE', 'FACEBOOK', 'X']),
      url: z.url(),
    }),
  ),
});
export type SiteContent = z.infer<typeof siteContentSchema>;
