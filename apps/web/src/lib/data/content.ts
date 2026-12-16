import 'server-only';
import {
  type Course,
  type CourseCategory,
  type EnrolmentInfo,
  type InternshipProgram,
  type Partner,
  type Program,
  type Service,
  type SiteContent,
  type SuccessProject,
  type LeadershipTestimonial,
  type Testimonial,
  courseCategorySchema,
  enrolmentInfoSchema,
  partnerSchema,
  programCatalogueSchema,
  serviceSchema,
  siteContentSchema,
  successProjectSchema,
  leadershipTestimonialSchema,
  testimonialSchema,
} from '@up-skills-hub/shared';
import { z } from 'zod';
import courseSeed from './sample/courses.json';
import { sampleEnrolmentInfo } from './sample/enrolment';
import internshipSeed from './sample/internship.json';
import { samplePartners } from './sample/partners';
import { sampleServices } from './sample/services';
import { sampleSiteContent } from './sample/site-content';
import { sampleProjects, sampleLeadershipTestimonial, sampleTestimonials } from './sample/stories';

/*
 * Content loaders for the public site. Pages and components get content only
 * through these functions, never from the sample files directly.
 *
 * TODO(FR-ADM-08, FR-ADM-03): replace each body with a call to the public
 * content API (serverApi().GET('/api/…')) once those endpoints exist. The
 * schemas parse the data either way, so the return types will not change.
 */

export async function getSiteContent(): Promise<SiteContent> {
  return siteContentSchema.parse(sampleSiteContent);
}

/**
 * The whole program catalogue in guide order (FR-CRS-01, FR-CRS-03): the 41
 * training programs and the Academic Internship. `programCatalogueSchema`
 * rejects a broken catalogue, and every program page is rendered at build
 * time, so bad seed data fails the build.
 */
export async function listPrograms(): Promise<Program[]> {
  const { defaults, programs } = courseSeed;
  return programCatalogueSchema
    .parse([
      ...programs.map((program) => ({ kind: 'training', ...defaults, ...program })),
      internshipSeed,
    ])
    .toSorted((a, b) => a.number - b.number);
}

/** The 41 numbered training programs, in guide order. */
export async function listCourses(): Promise<Course[]> {
  return (await listPrograms()).filter((program) => program.kind === 'training');
}

export async function getCourse(slug: string): Promise<Course | null> {
  return (await listCourses()).find((course) => course.slug === slug) ?? null;
}

/** The Academic Internship & Mentorship Program entry (level fees for /internship). */
export async function getInternshipProgram(): Promise<InternshipProgram> {
  const internship = (await listPrograms()).find((program) => program.kind === 'internship');
  if (!internship) throw new Error('The catalogue has no internship program');
  return internship;
}

/** Text lines shown with a category, e.g. language packages that are not programs. */
export async function getCategoryNotes(): Promise<Partial<Record<CourseCategory, string[]>>> {
  return z.partialRecord(courseCategorySchema, z.array(z.string())).parse(courseSeed.categoryNotes);
}

/** Registration fee and payment details for the Programs page and registration form. */
export async function getEnrolmentInfo(): Promise<EnrolmentInfo> {
  return enrolmentInfoSchema.parse(sampleEnrolmentInfo);
}

/** Partner logos, in display order. */
export async function listPartners(): Promise<Partner[]> {
  return z.array(partnerSchema).parse(samplePartners);
}

export async function listServices(): Promise<Service[]> {
  return z
    .array(serviceSchema)
    .parse(sampleServices)
    .toSorted((a, b) => a.sortOrder - b.sortOrder);
}

export async function getService(slug: string): Promise<Service | null> {
  return (await listServices()).find((service) => service.slug === slug) ?? null;
}

export async function listTestimonials(
  filter: { type?: Testimonial['type']; featured?: boolean } = {},
): Promise<Testimonial[]> {
  return z
    .array(testimonialSchema)
    .parse(sampleTestimonials)
    .filter((t) => (filter.type ? t.type === filter.type : true))
    .filter((t) => (filter.featured === undefined ? true : t.featured === filter.featured));
}

export async function listSuccessProjects(): Promise<SuccessProject[]> {
  return z.array(successProjectSchema).parse(sampleProjects);
}

/** FR-STR-02: the CEO's message that opens Success Stories, if there is one. */
export async function getLeadershipTestimonial(): Promise<LeadershipTestimonial | null> {
  return leadershipTestimonialSchema.parse(sampleLeadershipTestimonial);
}
