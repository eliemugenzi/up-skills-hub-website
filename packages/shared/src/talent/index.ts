import { z } from 'zod';
import { courseCategorySchema, trainingCategorySchema } from '../content/index.js';
import { EnrolmentStatus } from '../registrations/index.js';
import { MemberKind } from '../auth/index.js';
import { SkillLevel } from '../enums/index.js';

/*
 * Trainee profiles, skills and portfolios (Phase 3, PR 1): T6 My profile,
 * T2 Skills & portfolio, AD9 Skills list. Interns have the same profile.
 */

// Skills list (AD9)

export const SKILL_NAME_MAX = 60;
/** A trainee lists at most this many skills (T2). */
export const TRAINEE_SKILLS_MAX = 10;

/** Skills use the training program categories, in the Programs page order. */
export const skillCategorySchema = trainingCategorySchema;
export type SkillCategory = z.infer<typeof skillCategorySchema>;
export const SKILL_CATEGORIES = skillCategorySchema.options;

export const SKILL_LEVELS = Object.values(SkillLevel);
export const skillLevelSchema = z.enum(SkillLevel);

const skillName = z
  .string()
  .trim()
  .min(1, 'Enter the skill name.')
  .max(SKILL_NAME_MAX, `Use at most ${SKILL_NAME_MAX} characters.`);

/** A skill trainees can pick (only visible ones are offered). */
export const skillSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  category: skillCategorySchema,
});
export type Skill = z.infer<typeof skillSchema>;
export const skillListResponseSchema = z.object({ skills: z.array(skillSchema) });
export type SkillListResponse = z.infer<typeof skillListResponseSchema>;

export const adminSkillSchema = skillSchema.extend({
  visible: z.boolean(),
  /** Trainee and intern profiles that list the skill. */
  traineeCount: z.number().int(),
  /** Tasks that ask for it (0 until tasks exist). */
  taskCount: z.number().int(),
});
export type AdminSkill = z.infer<typeof adminSkillSchema>;
export const adminSkillListResponseSchema = z.object({ skills: z.array(adminSkillSchema) });
export type AdminSkillListResponse = z.infer<typeof adminSkillListResponseSchema>;
export const adminSkillResponseSchema = z.object({ skill: adminSkillSchema });

export const createSkillSchema = z.object({ name: skillName, category: skillCategorySchema });
export type CreateSkillInput = z.infer<typeof createSkillSchema>;

/** Rename, move to another category, hide or show: any subset. */
export const updateSkillSchema = z
  .object({
    name: skillName.optional(),
    category: skillCategorySchema.optional(),
    visible: z.boolean().optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: 'Change at least one field.',
  });
export type UpdateSkillInput = z.infer<typeof updateSkillSchema>;

/** Merge one skill into another: profiles and projects move to the target. */
export const mergeSkillSchema = z.object({ intoId: z.uuid('Choose the skill to merge into.') });
export type MergeSkillInput = z.infer<typeof mergeSkillSchema>;

// Districts

/** Rwanda's 30 districts by province, for the profile's location. */
export const Province = {
  KIGALI: 'KIGALI',
  EASTERN: 'EASTERN',
  NORTHERN: 'NORTHERN',
  SOUTHERN: 'SOUTHERN',
  WESTERN: 'WESTERN',
} as const;
export type Province = (typeof Province)[keyof typeof Province];

const DISTRICTS_BY_PROVINCE = {
  KIGALI: ['Gasabo', 'Kicukiro', 'Nyarugenge'],
  EASTERN: ['Bugesera', 'Gatsibo', 'Kayonza', 'Kirehe', 'Ngoma', 'Nyagatare', 'Rwamagana'],
  NORTHERN: ['Burera', 'Gakenke', 'Gicumbi', 'Musanze', 'Rulindo'],
  SOUTHERN: [
    'Gisagara',
    'Huye',
    'Kamonyi',
    'Muhanga',
    'Nyamagabe',
    'Nyanza',
    'Nyaruguru',
    'Ruhango',
  ],
  WESTERN: ['Karongi', 'Ngororero', 'Nyabihu', 'Nyamasheke', 'Rubavu', 'Rusizi', 'Rutsiro'],
} as const satisfies Record<Province, readonly string[]>;

type DistrictName = (typeof DISTRICTS_BY_PROVINCE)[Province][number];
/** A district's value: its name in capitals, e.g. GASABO. */
export type District = Uppercase<DistrictName>;

/** Each district's value, its name and its province. */
export const RWANDA_DISTRICTS = (Object.keys(DISTRICTS_BY_PROVINCE) as Province[]).flatMap(
  (province) =>
    DISTRICTS_BY_PROVINCE[province].map((name: DistrictName) => ({
      value: name.toUpperCase() as District,
      name,
      province,
    })),
);
export const districtSchema = z.enum(
  RWANDA_DISTRICTS.map((district) => district.value) as [District, ...District[]],
);

export function districtName(value: string | null): string | null {
  return RWANDA_DISTRICTS.find((district) => district.value === value)?.name ?? null;
}

// My profile (T6)

export const PROFILE_HEADLINE_MAX = 60;
export const PROFILE_BIO_MAX = 500;

/** Profile photos and portfolio images: PNG, JPG or WebP, judged by their bytes. */
export const PROFILE_PHOTO_UPLOAD = { maxBytes: 2 * 1024 * 1024 } as const;
export const PORTFOLIO_IMAGE_UPLOAD = { maxBytes: 5 * 1024 * 1024, maxCount: 5 } as const;

export const traineeSkillSchema = skillSchema.extend({ level: skillLevelSchema });
export type TraineeSkill = z.infer<typeof traineeSkillSchema>;

export const PORTFOLIO_TITLE_MAX = 80;
export const PORTFOLIO_DESCRIPTION_MAX = 300;
export const PORTFOLIO_TECHNOLOGIES_MAX = 8;
export const PORTFOLIO_PROJECTS_MAX = 12;

export const portfolioProjectSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  description: z.string(),
  link: z.string().nullable(),
  technologies: z.array(skillSchema),
  /** Image addresses, in order; the first is the cover. */
  images: z.array(z.string()),
});
export type PortfolioProject = z.infer<typeof portfolioProjectSchema>;

/** What a profile still needs. The first three plus the switch make it public (FR-TAL-03). */
export const profileChecklistSchema = z.object({
  photo: z.boolean(),
  headline: z.boolean(),
  bio: z.boolean(),
  /** At least 3 skills: guidance only; one is enough to go public. */
  threeSkills: z.boolean(),
  project: z.boolean(),
});
export type ProfileChecklist = z.infer<typeof profileChecklistSchema>;

export const myProfileSchema = z.object({
  memberId: z.string(),
  kind: z.enum(MemberKind),
  fullName: z.string(),
  photoUrl: z.string().nullable(),
  headline: z.string().nullable(),
  bio: z.string().nullable(),
  district: districtSchema.nullable(),
  /** The latest program, for "Frontend Development · Graduated Dec 2026". */
  program: z
    .object({
      name: z.string(),
      status: z.enum(EnrolmentStatus),
      completedOn: z.iso.date().nullable(),
    })
    .nullable(),
  showPublicly: z.boolean(),
  /** Public address segment (/talent/<slug>), set the first time the profile goes public. */
  slug: z.string().nullable(),
  skills: z.array(traineeSkillSchema),
  projects: z.array(portfolioProjectSchema),
  checklist: profileChecklistSchema,
  /** 0–100, from the checklist (each item 20). */
  strength: z.number().int(),
  /** Photo, bio and a skill are present (FR-TAL-03). */
  canPublish: z.boolean(),
  /** Shown in Browse Talent right now: canPublish and the switch on. */
  isPublic: z.boolean(),
});
export type MyProfile = z.infer<typeof myProfileSchema>;
export const myProfileResponseSchema = z.object({ profile: myProfileSchema });
export type MyProfileResponse = z.infer<typeof myProfileResponseSchema>;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use at most ${max} characters.`)
    .transform((value) => (value === '' ? null : value))
    .nullable();

export const updateMyProfileSchema = z.object({
  headline: optionalText(PROFILE_HEADLINE_MAX),
  bio: optionalText(PROFILE_BIO_MAX),
  district: districtSchema.nullable(),
  showPublicly: z.boolean(),
});
export type UpdateMyProfileInput = z.input<typeof updateMyProfileSchema>;

/** The whole skills list at once, in display order. */
export const updateMySkillsSchema = z.object({
  skills: z
    .array(z.object({ skillId: z.uuid(), level: skillLevelSchema }))
    .max(TRAINEE_SKILLS_MAX, `Add at most ${TRAINEE_SKILLS_MAX} skills.`)
    .refine((list) => new Set(list.map((item) => item.skillId)).size === list.length, {
      message: 'Each skill can be listed once.',
    }),
});
export type UpdateMySkillsInput = z.infer<typeof updateMySkillsSchema>;

/** https:// or http:// addresses only. */
export const webLinkSchema = z
  .string()
  .trim()
  .max(300, 'Use at most 300 characters.')
  .pipe(z.url({ protocol: /^https?$/, error: 'Enter a full web address starting with https://' }));

export const portfolioProjectFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Enter the project title.')
    .max(PORTFOLIO_TITLE_MAX, `Use at most ${PORTFOLIO_TITLE_MAX} characters.`),
  description: z
    .string()
    .trim()
    .min(1, 'Describe the project.')
    .max(PORTFOLIO_DESCRIPTION_MAX, `Use at most ${PORTFOLIO_DESCRIPTION_MAX} characters.`),
  link: z.union([z.literal('').transform(() => null), webLinkSchema]).nullable(),
  technologyIds: z
    .array(z.uuid())
    .max(PORTFOLIO_TECHNOLOGIES_MAX, `Pick at most ${PORTFOLIO_TECHNOLOGIES_MAX}.`),
  /** Images already uploaded that stay, in order; new files are appended after them. */
  keepImages: z.array(z.string()).max(PORTFOLIO_IMAGE_UPLOAD.maxCount),
});
export type PortfolioProjectFormInput = z.input<typeof portfolioProjectFormSchema>;

/** The checklist, strength and publish rule, from what the profile holds. */
export function profileProgress(profile: {
  photoUrl: string | null;
  headline: string | null;
  bio: string | null;
  skillCount: number;
  projectCount: number;
}): { checklist: ProfileChecklist; strength: number; canPublish: boolean } {
  const checklist: ProfileChecklist = {
    photo: Boolean(profile.photoUrl),
    headline: Boolean(profile.headline?.trim()),
    bio: Boolean(profile.bio?.trim()),
    threeSkills: profile.skillCount >= 3,
    project: profile.projectCount >= 1,
  };
  const done = Object.values(checklist).filter(Boolean).length;
  return {
    checklist,
    strength: done * 20,
    canPublish: checklist.photo && checklist.bio && profile.skillCount >= 1,
  };
}

// Browse Talent (M1) and the public profile (M2)

/** FR-TAL-02: 12 cards per page. */
export const TALENT_PAGE_SIZE = 12;

export const TalentSort = {
  TOP_RATED: 'TOP_RATED',
  MOST_TASKS: 'MOST_TASKS',
  NEWEST: 'NEWEST',
} as const;
export type TalentSort = (typeof TalentSort)[keyof typeof TalentSort];
export const TALENT_SORTS = Object.values(TalentSort);

/** One value or a repeated query parameter, as a list. */
const manyIds = z
  .union([z.uuid(), z.array(z.uuid()).max(TRAINEE_SKILLS_MAX)])
  .optional()
  .transform((value) => (value === undefined ? [] : Array.isArray(value) ? value : [value]));

export const talentListQuerySchema = z.object({
  /** Skills: profiles listing any of them. */
  skill: manyIds,
  /** Program category of any of the person's programs. */
  category: courseCategorySchema.optional(),
  /** Minimum average rating, 1–5. */
  minRating: z.coerce.number().min(1).max(5).optional(),
  /** Name or skill. */
  q: z.string().trim().max(100).optional(),
  sort: z.enum(TalentSort).default(TalentSort.TOP_RATED),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});
export type TalentListQuery = z.input<typeof talentListQuerySchema>;

/** The average of employers' ratings; null until the first one ("New talent"). */
export const talentRatingSchema = z
  .object({ average: z.number(), count: z.number().int() })
  .nullable();

export const talentProgramSchema = z
  .object({
    name: z.string(),
    category: courseCategorySchema,
    status: z.enum(EnrolmentStatus),
    completedOn: z.iso.date().nullable(),
  })
  .nullable();
export type TalentProgram = z.infer<typeof talentProgramSchema>;

/** A Browse Talent card (FR-TAL-01). Never phone, email or member ID (FR-PRF-02, SRD Q8). */
export const talentCardSchema = z.object({
  slug: z.string(),
  fullName: z.string(),
  kind: z.enum(MemberKind),
  photoUrl: z.string().nullable(),
  headline: z.string().nullable(),
  district: districtSchema.nullable(),
  /** The first skills in the trainee's order. */
  skills: z.array(skillSchema),
  skillCount: z.number().int(),
  program: talentProgramSchema,
  rating: talentRatingSchema,
  completedTasks: z.number().int(),
});
export type TalentCard = z.infer<typeof talentCardSchema>;

export const talentSkillCountSchema = skillSchema.extend({ count: z.number().int() });
export type TalentSkillCount = z.infer<typeof talentSkillCountSchema>;

export const talentListResponseSchema = z.object({
  talent: z.array(talentCardSchema),
  total: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
  /** The skills most listed on public profiles, for the filter. */
  skillCounts: z.array(talentSkillCountSchema),
});
export type TalentListResponse = z.infer<typeof talentListResponseSchema>;

/** The public profile (M2, FR-PRF-01), with completed tasks and visible reviews. */
export const publicProfileSchema = z.object({
  slug: z.string(),
  fullName: z.string(),
  kind: z.enum(MemberKind),
  photoUrl: z.string().nullable(),
  headline: z.string().nullable(),
  district: districtSchema.nullable(),
  bio: z.string(),
  skills: z.array(traineeSkillSchema),
  projects: z.array(portfolioProjectSchema),
  program: talentProgramSchema,
  rating: talentRatingSchema,
  completedTasks: z.array(
    z.object({
      title: z.string(),
      employer: z.string(),
      completedOn: z.iso.date(),
      rating: z.number().nullable(),
    }),
  ),
  reviews: z.array(
    z.object({
      employer: z.string(),
      date: z.iso.date(),
      stars: z.number().int(),
      comment: z.string().nullable(),
      tags: z.array(z.string()),
    }),
  ),
});
export type PublicProfile = z.infer<typeof publicProfileSchema>;
export const publicProfileResponseSchema = z.object({ profile: publicProfileSchema });
