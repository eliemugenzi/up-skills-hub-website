import { programListResponseSchema, programResponseSchema } from '@up-skills-hub/shared';
import { createZodDto } from 'nestjs-zod';

export class ProgramListResponseDto extends createZodDto(programListResponseSchema) {}
export class ProgramResponseDto extends createZodDto(programResponseSchema) {}
