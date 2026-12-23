import {
  adminUserListResponseSchema,
  adminUserResponseSchema,
  inviteAdminSchema,
  securitySettingsSchema,
  updateAdminAccountSchema,
} from '@up-skills-hub/shared';
import { createZodDto } from 'nestjs-zod';

export class AdminUserListResponseDto extends createZodDto(adminUserListResponseSchema) {}
export class AdminUserResponseDto extends createZodDto(adminUserResponseSchema) {}
export class InviteAdminDto extends createZodDto(inviteAdminSchema) {}
export class UpdateAdminAccountDto extends createZodDto(updateAdminAccountSchema) {}
export class SecuritySettingsDto extends createZodDto(securitySettingsSchema) {}
