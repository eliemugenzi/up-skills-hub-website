import { z } from 'zod';
import {
  leadershipTestimonialSchema,
  successProjectSchema,
  testimonialSchema,
} from '../content/index.js';
import { publishedSchema } from '../site-sections/index.js';

/*
 * AD12 Success stories (FR-ADM-08, FR-STR-01–03): testimonials, internship
 * stories, trainee projects and the CEO's message. A story is only shown
 * once the person has agreed to publish it (Rwanda Law N° 058/2021): it can
 * be saved hidden without that, never shown.
 */

export const StoryType = { TESTIMONIAL: 'TESTIMONIAL', INTERNSHIP: 'INTERNSHIP' } as const;
export type StoryType = (typeof StoryType)[keyof typeof StoryType];

export const STORY_QUOTE_MAX = 300;
export const STORY_NAME_MAX = 120;
export const PROJECT_TECHNOLOGIES_MAX = 8;
export const PROJECT_TRAINEES_MAX = 6;
export const LEADERSHIP_QUOTE_MAX = 600;

const text = (max: number, empty: string) =>
  z.string().trim().min(1, empty).max(max, `Use at most ${max} characters.`);
const optionalText = (max: number) => z.string().trim().max(max, `Use at most ${max} characters.`);

export const CONSENT_NEEDED_MESSAGE = 'Confirm the person agreed before publishing.';

export const storyInputSchema = z
  .object({
    type: z.enum([StoryType.TESTIMONIAL, StoryType.INTERNSHIP]),
    name: text(STORY_NAME_MAX, 'Enter the person’s name.'),
    program: text(120, 'Choose or enter the program.'),
    currentRole: optionalText(120),
    cohort: optionalText(40),
    tag: optionalText(40),
    quote: text(STORY_QUOTE_MAX, 'Enter the quote.'),
    featured: z.boolean(),
    visible: z.boolean(),
    /** The person agreed to have this published. */
    consent: z.boolean(),
  })
  .refine((story) => !story.visible || story.consent, {
    path: ['consent'],
    message: CONSENT_NEEDED_MESSAGE,
  });
export type StoryInput = z.input<typeof storyInputSchema>;

export const adminStorySchema = testimonialSchema.extend({
  visible: z.boolean(),
  sortOrder: z.number().int(),
  /** When and by whom consent was recorded; null until it is. */
  consentAt: z.iso.datetime({ offset: true }).nullable(),
  consentBy: z.string().nullable(),
});
export type AdminStory = z.infer<typeof adminStorySchema>;

/** An https address; "example.rw" is accepted and stored with https://. */
const liveUrlSchema = z
  .string()
  .trim()
  .max(300, 'Use at most 300 characters.')
  .transform((value) => (value && !/^https?:\/\//i.test(value) ? `https://${value}` : value))
  .pipe(
    z.union([z.literal(''), z.url({ protocol: /^https?$/, error: 'Enter a valid web address.' })]),
  );

/** Empty boxes in the form are dropped, not refused. */
const lines = (max: number, each: number, empty: string) =>
  z
    .array(z.string().trim().max(each, `Use at most ${each} characters.`))
    .max(max)
    .transform((items) => items.filter(Boolean))
    .refine((items) => items.length > 0, empty);

export const projectInputSchema = z.object({
  title: text(120, 'Enter the project title.'),
  description: text(600, 'Describe the project.'),
  technologies: lines(PROJECT_TECHNOLOGIES_MAX, 30, 'Add at least one technology.'),
  trainees: lines(PROJECT_TRAINEES_MAX, STORY_NAME_MAX, 'Add at least one trainee.'),
  liveUrl: liveUrlSchema,
  visible: z.boolean(),
});
export type ProjectInput = z.input<typeof projectInputSchema>;

export const adminProjectSchema = successProjectSchema.extend({
  visible: z.boolean(),
  sortOrder: z.number().int(),
});
export type AdminProject = z.infer<typeof adminProjectSchema>;

/** The CEO's message; hidden (and absent from the site) until it has a quote and is shown. */
export const leadershipInputSchema = z
  .object({
    name: optionalText(STORY_NAME_MAX),
    role: optionalText(120),
    quote: optionalText(LEADERSHIP_QUOTE_MAX),
    visible: z.boolean(),
  })
  .superRefine((message, ctx) => {
    if (!message.visible) return;
    for (const [field, label] of [
      ['name', 'Enter the name.'],
      ['role', 'Enter the role.'],
      ['quote', 'Enter the message.'],
    ] as const) {
      if (!message[field]) ctx.addIssue({ code: 'custom', path: [field], message: label });
    }
  });
export type LeadershipInput = z.input<typeof leadershipInputSchema>;

export const adminLeadershipSchema = z.object({
  name: z.string(),
  role: z.string(),
  quote: z.string(),
  photoUrl: z.string().nullable(),
  visible: z.boolean(),
});
export type AdminLeadership = z.infer<typeof adminLeadershipSchema>;

// Responses

export const publicStoriesResponseSchema = z.object({
  testimonials: z.array(testimonialSchema),
  projects: z.array(successProjectSchema),
  leadership: leadershipTestimonialSchema.nullable(),
});
export type PublicStories = z.infer<typeof publicStoriesResponseSchema>;

export const adminStoriesResponseSchema = z.object({
  testimonials: z.array(adminStorySchema),
  projects: z.array(adminProjectSchema),
  leadership: adminLeadershipSchema,
  leadershipPublished: publishedSchema,
});
export type AdminStories = z.infer<typeof adminStoriesResponseSchema>;
export const adminStoryResponseSchema = z.object({ story: adminStorySchema });
export const adminProjectResponseSchema = z.object({ project: adminProjectSchema });
