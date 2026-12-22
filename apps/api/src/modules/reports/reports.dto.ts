import { adminOverviewResponseSchema } from '@up-skills-hub/shared';
import { createZodDto } from 'nestjs-zod';

export class AdminOverviewResponseDto extends createZodDto(adminOverviewResponseSchema) {}
