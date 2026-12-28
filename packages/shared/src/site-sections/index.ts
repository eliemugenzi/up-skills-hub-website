import { z } from 'zod';
import { contentIconSchema, siteContentSchema } from '../content/index.js';

/*
 * AD9 Site content (FR-ADM-08, FR-ABT-01): the public site's editable text,
 * figures and contact details, in sections an admin publishes one at a time
 * (saving goes live, there are no drafts), plus the team on About Us.
 * The Internship page's texts are not part of AD9 and stay in the web app.
 */

export const SiteSection = {
  HERO: 'HERO',
  STATS: 'STATS',
  INTRO: 'INTRO',
  ABOUT: 'ABOUT',
  APPROACH: 'APPROACH',
  CONTACT: 'CONTACT',
  SOCIAL: 'SOCIAL',
} as const;
export type SiteSection = (typeof SiteSection)[keyof typeof SiteSection];
export const SITE_SECTIONS = Object.values(SiteSection);

/** Sections with one uploaded image (the Home hero photo, the About photo). */
export const SiteImageSection = { HERO: SiteSection.HERO, ABOUT: SiteSection.ABOUT } as const;
export type SiteImageSection = (typeof SiteImageSection)[keyof typeof SiteImageSection];

/** Home shows exactly four counters and four "What is Up Skills Hub" pillars. */
export const HOME_STATS_COUNT = 4;
export const HOME_PILLARS_COUNT = 4;
export const ABOUT_PARAGRAPHS_MAX = 5;
export const APPROACH_STEPS_MIN = 3;
export const APPROACH_STEPS_MAX = 6;
export const TEAM_NAME_MAX = 120;
export const TEAM_ROLE_MAX = 120;

const text = (max: number, empty: string) =>
  z.string().trim().min(1, empty).max(max, `Use at most ${max} characters.`);
const optionalText = (max: number) => z.string().trim().max(max, `Use at most ${max} characters.`);

/** A phone number as people write it: +250 781 796 283, 0781796283… */
const phoneText = (empty: string) =>
  text(30, empty).regex(/^\+?[\d\s()-]{9,}$/, 'Enter a valid phone number.');

const iconText = (titleMax: number, textMax: number) =>
  z.object({
    icon: contentIconSchema,
    title: text(titleMax, 'Enter a title.'),
    text: text(textMax, 'Enter the text.'),
  });

export const heroSectionSchema = z
  .object({
    overline: text(200, 'Enter the overline.'),
    headline: text(120, 'Enter the headline.'),
    highlight: text(60, 'Enter the highlighted words.'),
    subtext: text(300, 'Enter the sub-text.'),
    imageAlt: text(160, 'Describe the photo for people who can’t see it.'),
  })
  .refine((hero) => hero.headline.includes(hero.highlight), {
    path: ['highlight'],
    message: 'Use words that appear in the headline, written the same way.',
  });

export const statsSectionSchema = z.object({
  achievements: z
    .array(
      z.object({
        icon: contentIconSchema,
        value: text(12, 'Enter the number, e.g. 610+.'),
        label: text(40, 'Enter the label.'),
        description: optionalText(80),
      }),
    )
    .length(HOME_STATS_COUNT),
});

export const introSectionSchema = z.object({
  heading: text(120, 'Enter the heading.'),
  pillars: z.array(iconText(60, 200)).length(HOME_PILLARS_COUNT),
});

export const aboutSectionSchema = z.object({
  intro: z
    .array(text(800, 'Enter the paragraph or remove it.'))
    .min(1, 'Add at least one paragraph.')
    .max(ABOUT_PARAGRAPHS_MAX),
  mission: text(400, 'Enter the mission.'),
  vision: text(400, 'Enter the vision.'),
  imageAlt: text(160, 'Describe the photo for people who can’t see it.'),
});

export const approachSectionSchema = z.object({
  approach: z
    .array(
      z.object({ title: text(40, 'Enter the step name.'), text: text(200, 'Enter the text.') }),
    )
    .min(APPROACH_STEPS_MIN, `Keep at least ${APPROACH_STEPS_MIN} steps.`)
    .max(APPROACH_STEPS_MAX),
});

export const contactSectionSchema = z.object({
  address: text(200, 'Enter the address.'),
  area: text(60, 'Enter the area, e.g. Remera, Kigali.'),
  email: z.string().trim().pipe(z.email('Enter a valid email address.')),
  phone: phoneText('Enter the phone number.'),
  whatsapp: z.union([z.literal(''), phoneText('Enter the WhatsApp number.')]),
  openingHours: text(120, 'Enter the opening hours.'),
  mapQuery: text(200, 'Enter the place to show on the map.'),
});

export const SOCIAL_NETWORKS = ['LINKEDIN', 'INSTAGRAM', 'YOUTUBE', 'FACEBOOK', 'X'] as const;
export type SocialNetwork = (typeof SOCIAL_NETWORKS)[number];

/** An https address; "linkedin.com/company/x" is accepted and stored with https://. */
const webAddress = z
  .string()
  .trim()
  .max(300, 'Use at most 300 characters.')
  .transform((value) => (value && !/^https?:\/\//i.test(value) ? `https://${value}` : value))
  .pipe(
    z.union([
      z.literal(''),
      z.url({ protocol: /^https$/, error: 'Enter a valid https:// address.' }),
    ]),
  );

/** One field per network; empty ones are not shown in the footer. */
export const socialSectionSchema = z.object({
  links: z.object(
    Object.fromEntries(SOCIAL_NETWORKS.map((network) => [network, webAddress])) as Record<
      SocialNetwork,
      typeof webAddress
    >,
  ),
});

export const updateSiteSectionSchema = z.discriminatedUnion('section', [
  z.object({ section: z.literal(SiteSection.HERO), value: heroSectionSchema }),
  z.object({ section: z.literal(SiteSection.STATS), value: statsSectionSchema }),
  z.object({ section: z.literal(SiteSection.INTRO), value: introSectionSchema }),
  z.object({ section: z.literal(SiteSection.ABOUT), value: aboutSectionSchema }),
  z.object({ section: z.literal(SiteSection.APPROACH), value: approachSectionSchema }),
  z.object({ section: z.literal(SiteSection.CONTACT), value: contactSectionSchema }),
  z.object({ section: z.literal(SiteSection.SOCIAL), value: socialSectionSchema }),
]);
export type UpdateSiteSectionInput = z.input<typeof updateSiteSectionSchema>;
export type HeroSectionInput = z.input<typeof heroSectionSchema>;
export type StatsSectionInput = z.input<typeof statsSectionSchema>;
export type IntroSectionInput = z.input<typeof introSectionSchema>;
export type AboutSectionInput = z.input<typeof aboutSectionSchema>;
export type ApproachSectionInput = z.input<typeof approachSectionSchema>;
export type ContactSectionInput = z.input<typeof contactSectionSchema>;
export type SocialSectionInput = z.input<typeof socialSectionSchema>;

// Team members (FR-ABT-01)

/** "in/grace-uwimana" or a linkedin.com address; stored as https://www.linkedin.com/in/… */
export const linkedinUrlSchema = z
  .string()
  .trim()
  .max(300, 'Use at most 300 characters.')
  .transform((value) => {
    if (!value) return value;
    if (/^in\//i.test(value)) return `https://www.linkedin.com/${value}`;
    return /^https?:\/\//i.test(value) ? value : `https://${value}`;
  })
  .pipe(
    z.union([
      z.literal(''),
      z
        .url({
          protocol: /^https$/,
          hostname: /^([a-z0-9-]+\.)*linkedin\.com$/i,
          error: 'Enter a LinkedIn address, e.g. linkedin.com/in/name.',
        })
        .max(300),
    ]),
  );

export const teamMemberInputSchema = z.object({
  name: text(TEAM_NAME_MAX, 'Enter the name.'),
  role: text(TEAM_ROLE_MAX, 'Enter the role.'),
  linkedinUrl: linkedinUrlSchema,
  /** Staff only (I2 "Message mentor"); never on the public site. */
  email: z.union([z.literal(''), z.email('Enter a valid email address.').max(254)]).optional(),
  visible: z.boolean(),
});
export type TeamMemberInput = z.input<typeof teamMemberInputSchema>;

export const teamMemberSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  role: z.string(),
  linkedinUrl: z.string().nullable(),
  /** Null: the About page shows the person's initials. */
  photoUrl: z.string().nullable(),
});
export type TeamMember = z.infer<typeof teamMemberSchema>;

export const adminTeamMemberSchema = teamMemberSchema.extend({
  email: z.string().nullable(),
  visible: z.boolean(),
  sortOrder: z.number().int(),
});
export type AdminTeamMember = z.infer<typeof adminTeamMemberSchema>;

// Responses

/** Who last published a section, for "Last published 24 Dec 2026 by Diane". */
export const publishedSchema = z.object({
  at: z.iso.datetime({ offset: true }).nullable(),
  by: z.string().nullable(),
});
export type Published = z.infer<typeof publishedSchema>;

/** The public site content, with the Internship texts edited in AD5 and the team. */
export const publicSiteContentSchema = siteContentSchema.extend({
  team: z.array(teamMemberSchema),
});
export type PublicSiteContent = z.infer<typeof publicSiteContentSchema>;
export const publicSiteContentResponseSchema = z.object({ content: publicSiteContentSchema });

export const adminSiteContentSchema = z.object({
  content: siteContentSchema.omit({ internship: true }),
  published: z.record(z.enum(SITE_SECTIONS), publishedSchema),
  team: z.array(adminTeamMemberSchema),
  teamPublished: publishedSchema,
});
export type AdminSiteContent = z.infer<typeof adminSiteContentSchema>;
export const adminSiteContentResponseSchema = adminSiteContentSchema;
export const adminTeamMemberResponseSchema = z.object({ member: adminTeamMemberSchema });
export const adminTeamListResponseSchema = z.object({ team: z.array(adminTeamMemberSchema) });
