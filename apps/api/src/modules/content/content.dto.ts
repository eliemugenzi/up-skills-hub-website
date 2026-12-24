import {
  adminPartnerListResponseSchema,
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
