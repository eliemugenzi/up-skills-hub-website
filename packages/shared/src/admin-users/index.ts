import { z } from 'zod';
import { emailSchema } from '../auth/index.js';

/*
 * AD11 Settings (FR-ADM-10): staff accounts. There is one admin role; staff
 * sign in with their email, password and an emailed 6-digit code.
 */

export const ADMIN_NAME_MAX = 120;

/**
 * INVITED: the account exists but has never signed in (the temporary
 * password is still unused). It is derived, not stored.
 */
export const AdminUserStatus = {
  ACTIVE: 'ACTIVE',
  INVITED: 'INVITED',
  DEACTIVATED: 'DEACTIVATED',
} as const;
export type AdminUserStatus = (typeof AdminUserStatus)[keyof typeof AdminUserStatus];

const adminNameSchema = z
  .string()
  .trim()
  .min(2, 'Enter their full name.')
  .max(ADMIN_NAME_MAX, `Use at most ${ADMIN_NAME_MAX} characters.`);

export const adminUserSchema = z.object({
  id: z.uuid(),
  /** Null for staff created before names were asked for. */
  name: z.string().nullable(),
  email: z.string(),
  status: z.enum([AdminUserStatus.ACTIVE, AdminUserStatus.INVITED, AdminUserStatus.DEACTIVATED]),
  lastLoginAt: z.iso.datetime({ offset: true }).nullable(),
  createdAt: z.iso.datetime({ offset: true }),
  /** The signed-in admin: no actions on yourself. */
  isYou: z.boolean(),
});
export type AdminUser = z.infer<typeof adminUserSchema>;

export const adminUserListResponseSchema = z.object({ users: z.array(adminUserSchema) });
export type AdminUserListResponse = z.infer<typeof adminUserListResponseSchema>;

export const adminUserResponseSchema = z.object({ user: adminUserSchema });
export type AdminUserResponse = z.infer<typeof adminUserResponseSchema>;

/** Invite admin: the API emails a temporary password to this address. */
export const inviteAdminSchema = z.object({
  name: adminNameSchema,
  email: emailSchema,
});
export type InviteAdminInput = z.infer<typeof inviteAdminSchema>;

/** My account: the name shown to other staff. The email is the login, not edited here. */
export const updateAdminAccountSchema = z.object({ name: adminNameSchema });
export type UpdateAdminAccountInput = z.infer<typeof updateAdminAccountSchema>;

/**
 * The Security tab shows what the platform enforces; these come from the
 * API's configuration and are not edited in the app (AD11 decision).
 */
export const securitySettingsSchema = z.object({
  /** FR-AUTH-09: the emailed 6-digit code at staff sign-in. */
  adminLoginCode: z.boolean(),
  /** FR-AUTH-11: sessions without "Remember me" end after this much inactivity. */
  idleMinutes: z.number().int(),
  rememberDays: z.number().int(),
  /** FR-AUTH-07 */
  lockAfterAttempts: z.number().int(),
  lockMinutes: z.number().int(),
});
export type SecuritySettings = z.infer<typeof securitySettingsSchema>;

/**
 * SRD defaults for the marketplace posting fee (Phase 3). Shown read-only on
 * the Fees tab until they become admin settings stored in the database,
 * which is what the fee calculation will read; never use these directly.
 */
export const MARKETPLACE_FEE_DEFAULTS = {
  feePercent: 1,
  minimumFeeRwf: 500,
  minimumBudgetRwf: 10_000,
} as const;
