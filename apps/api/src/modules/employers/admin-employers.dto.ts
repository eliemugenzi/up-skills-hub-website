import {
  employerDetailResponseSchema,
  employerListQuerySchema,
  employerListResponseSchema,
  rejectEmployerSchema,
} from '@up-skills-hub/shared';
import { createZodDto } from 'nestjs-zod';

export class EmployerListQueryDto extends createZodDto(employerListQuerySchema) {}
export class EmployerListResponseDto extends createZodDto(employerListResponseSchema) {}
export class EmployerDetailResponseDto extends createZodDto(employerDetailResponseSchema) {}
export class RejectEmployerDto extends createZodDto(rejectEmployerSchema) {}
