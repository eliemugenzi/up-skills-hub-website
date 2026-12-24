import {
  adminInternshipResponseSchema,
  adminProgramListResponseSchema,
  adminProgramResponseSchema,
  internshipInputSchema,
  programInputSchema,
  programListResponseSchema,
  programResponseSchema,
} from '@up-skills-hub/shared';
import { createZodDto } from 'nestjs-zod';

export class ProgramListResponseDto extends createZodDto(programListResponseSchema) {}
export class ProgramResponseDto extends createZodDto(programResponseSchema) {}

// AD5 Programs (admin)
export class ProgramInputDto extends createZodDto(programInputSchema) {}
export class InternshipInputDto extends createZodDto(internshipInputSchema) {}
export class AdminProgramListResponseDto extends createZodDto(adminProgramListResponseSchema) {}
export class AdminProgramResponseDto extends createZodDto(adminProgramResponseSchema) {}
export class AdminInternshipResponseDto extends createZodDto(adminInternshipResponseSchema) {}
