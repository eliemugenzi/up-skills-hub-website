import 'server-only';
import {
  type Course,
  type EnrolmentInfo,
  type Service,
  type SiteContent,
  type SuccessProject,
  type TeamMember,
  type Testimonial,
  courseSchema,
  enrolmentInfoSchema,
  serviceSchema,
  siteContentSchema,
  successProjectSchema,
  teamMemberSchema,
  testimonialSchema,
} from '@up-skills-hub/shared';
import { z } from 'zod';
import { sampleCourses, sampleEnrolmentInfo } from './sample/courses';
import { sampleServices } from './sample/services';
import { sampleSiteContent } from './sample/site-content';
import { sampleProjects, sampleTestimonials } from './sample/stories';
import { sampleTeam } from './sample/team';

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

/** Published courses in the order set by the Admin (FR-CRS-03). */
export async function listCourses(options: { limit?: number } = {}): Promise<Course[]> {
  const courses = z
    .array(courseSchema)
    .parse(sampleCourses)
    .toSorted((a, b) => a.sortOrder - b.sortOrder);
  return options.limit ? courses.slice(0, options.limit) : courses;
}

export async function getCourse(slug: string): Promise<Course | null> {
  return (await listCourses()).find((course) => course.slug === slug) ?? null;
}

/** Registration fee and payment details for the Programs page and registration form. */
export async function getEnrolmentInfo(): Promise<EnrolmentInfo> {
  return enrolmentInfoSchema.parse(sampleEnrolmentInfo);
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

export async function listTeamMembers(): Promise<TeamMember[]> {
  return z.array(teamMemberSchema).parse(sampleTeam);
}
