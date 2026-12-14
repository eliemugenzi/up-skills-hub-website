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
  'compass',
  'file-spreadsheet',
  'folder-check',
  'globe',
  'graduation-cap',
  'handshake',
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

export const COURSE_MODES = ['online', 'onsite'] as const;
export const courseModeSchema = z.enum(COURSE_MODES);
export type CourseMode = z.infer<typeof courseModeSchema>;

export const COURSE_CATEGORIES = [
  'development',
  'data',
  'design',
  'security',
  'business',
  'office',
] as const;
export const courseCategorySchema = z.enum(COURSE_CATEGORIES);
export type CourseCategory = z.infer<typeof courseCategorySchema>;

/** FR-CRS-01, FR-CRD-02. Prices are per mode; null when the mode is not offered. */
export const courseSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string(),
  category: courseCategorySchema,
  icon: contentIconSchema,
  shortDescription: z.string(),
  overview: z.string(),
  skillsLearned: z.array(z.string()),
  duration: z.string(),
  level: z.string(),
  modes: z.array(courseModeSchema).min(1),
  price: z.object({ online: rwfAmountSchema.nullable(), onsite: rwfAmountSchema.nullable() }),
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
  sortOrder: z.number().int(),
});
export type Course = z.infer<typeof courseSchema>;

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
  type: z.enum(['testimonial', 'internship']),
  name: z.string(),
  course: z.string(),
  currentRole: z.string().nullable(),
  quote: z.string(),
  photoUrl: z.string().nullable(),
  featured: z.boolean(),
});
export type Testimonial = z.infer<typeof testimonialSchema>;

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

/** FR-ABT-01. */
export const teamMemberSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.string(),
  photoUrl: z.string().nullable(),
  linkedinUrl: z.string().nullable(),
});
export type TeamMember = z.infer<typeof teamMemberSchema>;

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
    z.object({ icon: contentIconSchema, value: z.string(), label: z.string() }),
  ),
  internship: z.object({
    intro: z.string(),
    whoCanApply: z.string(),
    duration: z.string(),
    tracks: z.string(),
    selectionSteps: z.array(z.object({ title: z.string(), text: z.string() })),
    benefits: z.array(iconTextSchema),
    imageUrl: z.string().nullable(),
    imageAlt: z.string(),
  }),
  about: z.object({
    intro: z.string(),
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
    whatsapp: z.string().nullable(),
  }),
  social: z.array(
    z.object({
      network: z.enum(['linkedin', 'instagram', 'youtube', 'facebook', 'x']),
      url: z.url(),
    }),
  ),
});
export type SiteContent = z.infer<typeof siteContentSchema>;
