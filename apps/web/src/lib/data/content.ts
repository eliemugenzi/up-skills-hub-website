import 'server-only';
import { unstable_rethrow } from 'next/navigation';
import { connection } from 'next/server';
import { cache } from 'react';
import {
  type Course,
  type CourseCategory,
  type EnrolmentInfo,
  type InternshipProgram,
  type Partner,
  type Program,
  type Service,
  type SiteContent,
  type TeamMember,
  type SuccessProject,
  type LeadershipTestimonial,
  type Testimonial,
  courseCategorySchema,
  enrolmentInfoSchema,
  partnerListResponseSchema,
  publicSiteContentResponseSchema,
  publicStoriesResponseSchema,
  programListResponseSchema,
  serviceListResponseSchema,
} from '@up-skills-hub/shared';
import { z } from 'zod';
import { CONTENT_TAGS, publicApi } from '@/lib/api/public';
import { sampleCategoryNotes } from './sample/category-notes';
import { sampleEnrolmentInfo } from './sample/enrolment';

/*
 * Content loaders for the public site. Pages and components get content only
 * through these functions, never from the sample files directly.
 *
 * Programs come from the API (GET /api/programs). Pages that show them are
 * rendered per request, never at build time (so building needs no API), and
 * the API's answer is cached for a few minutes (publicApi).
 *
 * Services and partners (AD13), the site's sections and team (AD9), success
 * stories (AD12) and the Internship texts (AD5) come from the API too, tagged
 * so an admin's save shows at once.
 *
 * Two things stay in code on purpose (decided 25 Dec 2026): the registration
 * fee and Mobile Money details (sample/enrolment.ts) and the language-package
 * notes on the Programs page (sample/category-notes.ts). Move them to the API
 * if admins need to change them; the schemas already parse them, so the
 * return types would not change.
 */

const loadSiteContent = cache(async () => {
  await connection();
  const { data, error } = await publicApi([CONTENT_TAGS.site]).GET('/api/site-content');
  if (!data) throw new Error(`Could not load site content from the API: ${JSON.stringify(error)}`);
  return publicSiteContentResponseSchema.parse(data).content;
});

/** The editable site text, figures and contact details (AD9), and the Internship texts (AD5). */
export async function getSiteContent(): Promise<SiteContent> {
  const { team: _team, ...content } = await loadSiteContent();
  return content;
}

/** The people in "Meet our team" on About Us, in the Admin's order (FR-ABT-01). */
export async function listTeam(): Promise<TeamMember[]> {
  return (await loadSiteContent()).team;
}

/**
 * The published catalogue in the Admin's order (FR-CRS-01, FR-CRS-03): the
 * training programs and the Academic Internship. Fetched once per request.
 */
export const listPrograms = cache(async (): Promise<Program[]> => {
  await connection();
  const { data, error } = await publicApi([CONTENT_TAGS.programs]).GET('/api/programs');
  if (!data) throw new Error(`Could not load programs from the API: ${JSON.stringify(error)}`);
  return programListResponseSchema.parse(data).programs;
});

/**
 * The catalogue, or null when the API cannot give it (down, or an error).
 * For parts of a page that can do without programs, such as the footer and
 * the home page sections, so one failing API call does not take the whole
 * site down. Pages that are about programs use listPrograms() and show the
 * error page instead.
 */
export async function listProgramsIfAvailable(): Promise<Program[] | null> {
  try {
    return await listPrograms();
  } catch (error) {
    // Next.js signals (e.g. "render this page per request") must pass through.
    unstable_rethrow(error);
    console.error('Programs are unavailable; showing the page without them.', error);
    return null;
  }
}

/** The 41 numbered training programs, in guide order. */
export async function listCourses(): Promise<Course[]> {
  return (await listPrograms()).filter((program) => program.kind === 'TRAINING');
}

export async function getCourse(slug: string): Promise<Course | null> {
  return (await listCourses()).find((course) => course.slug === slug) ?? null;
}

/** The Academic Internship & Mentorship Program entry (level fees for /internship). */
export async function getInternshipProgram(): Promise<InternshipProgram> {
  const internship = (await listPrograms()).find((program) => program.kind === 'INTERNSHIP');
  if (!internship) throw new Error('The catalogue has no internship program');
  return internship;
}

/** Text lines shown with a category, e.g. language packages that are not programs. */
export async function getCategoryNotes(): Promise<Partial<Record<CourseCategory, string[]>>> {
  return z.partialRecord(courseCategorySchema, z.array(z.string())).parse(sampleCategoryNotes);
}

/** Registration fee and payment details for the Programs page and registration form. */
export async function getEnrolmentInfo(): Promise<EnrolmentInfo> {
  return enrolmentInfoSchema.parse(sampleEnrolmentInfo);
}

/** The visible partner logos, in the Admin's order (AD13). Fetched once per request. */
export const listPartners = cache(async (): Promise<Partner[]> => {
  await connection();
  const { data, error } = await publicApi([CONTENT_TAGS.partners]).GET('/api/partners');
  if (!data) throw new Error(`Could not load partners from the API: ${JSON.stringify(error)}`);
  return partnerListResponseSchema.parse(data).partners;
});

/** The visible services, in the Admin's order (FR-SRV-01, AD13). Fetched once per request. */
export const listServices = cache(async (): Promise<Service[]> => {
  await connection();
  const { data, error } = await publicApi([CONTENT_TAGS.services]).GET('/api/services');
  if (!data) throw new Error(`Could not load services from the API: ${JSON.stringify(error)}`);
  return serviceListResponseSchema.parse(data).services;
});

export async function getService(slug: string): Promise<Service | null> {
  return (await listServices()).find((service) => service.slug === slug) ?? null;
}

/**
 * For page sections that can do without it (the Home services preview, the
 * partner strip): the loader's answer, or null when the API cannot give it,
 * so one failing call does not take the whole page down.
 */
export async function orNull<T>(load: () => Promise<T>, what: string): Promise<T | null> {
  try {
    return await load();
  } catch (error) {
    unstable_rethrow(error);
    console.error(`${what} are unavailable; showing the page without them.`, error);
    return null;
  }
}

/** Published stories with consent, visible projects and the CEO's message (AD12). */
const loadStories = cache(async () => {
  await connection();
  const { data, error } = await publicApi([CONTENT_TAGS.stories]).GET('/api/stories');
  if (!data)
    throw new Error(`Could not load success stories from the API: ${JSON.stringify(error)}`);
  return publicStoriesResponseSchema.parse(data);
});

export async function listTestimonials(
  filter: { type?: Testimonial['type']; featured?: boolean } = {},
): Promise<Testimonial[]> {
  return (await loadStories()).testimonials
    .filter((t) => (filter.type ? t.type === filter.type : true))
    .filter((t) => (filter.featured === undefined ? true : t.featured === filter.featured));
}

export async function listSuccessProjects(): Promise<SuccessProject[]> {
  return (await loadStories()).projects;
}

export async function getLeadershipTestimonial(): Promise<LeadershipTestimonial | null> {
  return (await loadStories()).leadership;
}
