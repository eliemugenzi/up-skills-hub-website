import {
  adminProjectResponseSchema,
  adminProjectSchema,
  adminStoriesResponseSchema,
  adminStoryResponseSchema,
  adminStorySchema,
  publicStoriesResponseSchema,
  adminPartnerListResponseSchema,
  adminSiteContentResponseSchema,
  adminTeamListResponseSchema,
  adminTeamMemberResponseSchema,
  publicSiteContentResponseSchema,
  aboutSectionSchema,
  approachSectionSchema,
  contactSectionSchema,
  heroSectionSchema,
  introSectionSchema,
  socialSectionSchema,
  statsSectionSchema,
  adminPartnerResponseSchema,
  adminServiceListResponseSchema,
  adminServiceResponseSchema,
  moveSchema,
  partnerListResponseSchema,
  serviceListResponseSchema,
  updateServiceSchema,
  visibilitySchema,
} from '@up-skills-hub/shared';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export class ServiceListResponseDto extends createZodDto(serviceListResponseSchema) {}
export class PartnerListResponseDto extends createZodDto(partnerListResponseSchema) {}
export class AdminServiceListResponseDto extends createZodDto(adminServiceListResponseSchema) {}
export class AdminServiceResponseDto extends createZodDto(adminServiceResponseSchema) {}
export class AdminPartnerListResponseDto extends createZodDto(adminPartnerListResponseSchema) {}
export class AdminPartnerResponseDto extends createZodDto(adminPartnerResponseSchema) {}
export class UpdateServiceDto extends createZodDto(updateServiceSchema) {}
export class VisibilityDto extends createZodDto(visibilitySchema) {}
export class MoveDto extends createZodDto(moveSchema) {}
/** Multipart partner form: the fields as JSON in `data` (partnerInputSchema), plus `logo`. */
export class PartnerFormDto extends createZodDto(z.object({ data: z.string().max(2000) })) {}

// AD9 Site content
export class PublicSiteContentResponseDto extends createZodDto(publicSiteContentResponseSchema) {}
export class AdminSiteContentResponseDto extends createZodDto(adminSiteContentResponseSchema) {}
export class HeroSectionDto extends createZodDto(heroSectionSchema) {}
export class StatsSectionDto extends createZodDto(statsSectionSchema) {}
export class IntroSectionDto extends createZodDto(introSectionSchema) {}
export class AboutSectionDto extends createZodDto(aboutSectionSchema) {}
export class ApproachSectionDto extends createZodDto(approachSectionSchema) {}
export class ContactSectionDto extends createZodDto(contactSectionSchema) {}
export class SocialSectionDto extends createZodDto(socialSectionSchema) {}
export class AdminTeamMemberResponseDto extends createZodDto(adminTeamMemberResponseSchema) {}
export class AdminTeamListResponseDto extends createZodDto(adminTeamListResponseSchema) {}
/** Multipart team form: the fields as JSON in `data` (teamMemberInputSchema), plus `photo`. */
export class TeamMemberFormDto extends createZodDto(z.object({ data: z.string().max(2000) })) {}

// AD12 Success stories
export class PublicStoriesResponseDto extends createZodDto(publicStoriesResponseSchema) {}
export class AdminStoriesResponseDto extends createZodDto(adminStoriesResponseSchema) {}
export class AdminStoryResponseDto extends createZodDto(adminStoryResponseSchema) {}
export class AdminProjectResponseDto extends createZodDto(adminProjectResponseSchema) {}
export class AdminStoryListResponseDto extends createZodDto(
  z.object({ testimonials: z.array(adminStorySchema) }),
) {}
export class AdminProjectListResponseDto extends createZodDto(
  z.object({ projects: z.array(adminProjectSchema) }),
) {}
/** Multipart forms in AD12: the fields as JSON in `data`, plus optional images. */
export class StoryFormDto extends createZodDto(z.object({ data: z.string().max(4000) })) {}
