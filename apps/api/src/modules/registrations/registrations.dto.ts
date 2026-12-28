import {
  cancelRegistrationSchema,
  enrolFromRegistrationResponseSchema,
  enrolFromRegistrationSchema,
  recordRegistrationPaymentSchema,
  registrationCountsResponseSchema,
  registrationNotesSchema,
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
export class EnrolFromRegistrationDto extends createZodDto(enrolFromRegistrationSchema) {}
export class EnrolFromRegistrationResponseDto extends createZodDto(
  enrolFromRegistrationResponseSchema,
) {}
export class RegistrationCountsResponseDto extends createZodDto(registrationCountsResponseSchema) {}
export class RecordRegistrationPaymentDto extends createZodDto(recordRegistrationPaymentSchema) {}
export class CancelRegistrationDto extends createZodDto(cancelRegistrationSchema) {}
export class RegistrationNotesDto extends createZodDto(registrationNotesSchema) {}
