import {
  enrolFromRegistrationResponseSchema,
  registrationDetailResponseSchema,
  registrationListQuerySchema,
  registrationListResponseSchema,
} from '@up-skills-hub/shared';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

/**
 * The multipart body of POST /api/registrations: the registration as JSON in
 * `data` (checked with registrationSchema), plus the optional files.
 */
export class RegistrationFormDto extends createZodDto(z.object({ data: z.string().max(20_000) })) {}

export class RegistrationListQueryDto extends createZodDto(registrationListQuerySchema) {}
export class RegistrationListResponseDto extends createZodDto(registrationListResponseSchema) {}
export class RegistrationDetailResponseDto extends createZodDto(registrationDetailResponseSchema) {}
export class EnrolFromRegistrationResponseDto extends createZodDto(
  enrolFromRegistrationResponseSchema,
) {}
