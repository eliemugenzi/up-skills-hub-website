import {
  adminOverviewResponseSchema,
  reportsExportQuerySchema,
  reportsQuerySchema,
  reportsResponseSchema,
} from '@up-skills-hub/shared';
import { createZodDto } from 'nestjs-zod';

export class AdminOverviewResponseDto extends createZodDto(adminOverviewResponseSchema) {}
export class ReportsQueryDto extends createZodDto(reportsQuerySchema) {}
export class ReportsExportQueryDto extends createZodDto(reportsExportQuerySchema) {}
export class ReportsResponseDto extends createZodDto(reportsResponseSchema) {}
