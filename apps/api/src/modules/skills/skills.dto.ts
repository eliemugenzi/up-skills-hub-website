import {
  adminSkillListResponseSchema,
  adminSkillResponseSchema,
  createSkillSchema,
  mergeSkillSchema,
  skillListResponseSchema,
  updateSkillSchema,
} from '@up-skills-hub/shared';
import { createZodDto } from 'nestjs-zod';

export class SkillListResponseDto extends createZodDto(skillListResponseSchema) {}
export class AdminSkillListResponseDto extends createZodDto(adminSkillListResponseSchema) {}
export class AdminSkillResponseDto extends createZodDto(adminSkillResponseSchema) {}
export class CreateSkillDto extends createZodDto(createSkillSchema) {}
export class UpdateSkillDto extends createZodDto(updateSkillSchema) {}
export class MergeSkillDto extends createZodDto(mergeSkillSchema) {}
