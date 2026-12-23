import {
  adminLoginResponseSchema,
  adminLoginSchema,
  adminVerifySchema,
  checkResetTokenSchema,
  employerLoginSchema,
  forgotPasswordSchema,
  okResponseSchema,
  resetPasswordSchema,
  resetTokenStatusSchema,
  sessionResponseSchema,
  changePasswordSchema,
  setPasswordSchema,
  traineeLoginSchema,
} from '@up-skills-hub/shared';
import { createZodDto } from 'nestjs-zod';

export class TraineeLoginDto extends createZodDto(traineeLoginSchema) {}
export class EmployerLoginDto extends createZodDto(employerLoginSchema) {}
export class AdminLoginDto extends createZodDto(adminLoginSchema) {}
export class AdminVerifyDto extends createZodDto(adminVerifySchema) {}
export class SetPasswordDto extends createZodDto(setPasswordSchema) {}
export class ChangePasswordDto extends createZodDto(changePasswordSchema) {}
export class ForgotPasswordDto extends createZodDto(forgotPasswordSchema) {}
export class CheckResetTokenDto extends createZodDto(checkResetTokenSchema) {}
export class ResetPasswordDto extends createZodDto(resetPasswordSchema) {}

export class SessionResponseDto extends createZodDto(sessionResponseSchema) {}
export class AdminLoginResponseDto extends createZodDto(adminLoginResponseSchema) {}
export class ResetTokenStatusDto extends createZodDto(resetTokenStatusSchema) {}
export class OkResponseDto extends createZodDto(okResponseSchema) {}
