import { healthResponseSchema } from '@up-skills-hub/shared';
import { createZodDto } from 'nestjs-zod';

export class HealthResponseDto extends createZodDto(healthResponseSchema) {}
