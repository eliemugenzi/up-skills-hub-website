/**
 * Domain enums shared by the API (database columns, validation) and the web
 * app (labels, badges). Values are stored as-is in PostgreSQL enum columns,
 * so renaming a value needs a migration.
 */

/** SRD 2.2. Visitors are unauthenticated, so they have no stored role. */
export const Role = {
  TRAINEE: 'trainee',
  EMPLOYER: 'employer',
  ADMIN: 'admin',
} as const;
export type Role = (typeof Role)[keyof typeof Role];

/** SRD 9, User.status. */
export const UserStatus = {
  PENDING: 'pending',
  ACTIVE: 'active',
  DEACTIVATED: 'deactivated',
} as const;
export type UserStatus = (typeof UserStatus)[keyof typeof UserStatus];

/** SRD 7 / FR-HIR-03. Allowed transitions are defined in the API tasks module. */
export const TaskStatus = {
  PENDING_PAYMENT: 'PENDING_PAYMENT',
  PENDING_APPROVAL: 'PENDING_APPROVAL',
  OPEN: 'OPEN',
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
  REJECTED: 'REJECTED',
  CANCELLED: 'CANCELLED',
  EXPIRED: 'EXPIRED',
  DISPUTED: 'DISPUTED',
} as const;
export type TaskStatus = (typeof TaskStatus)[keyof typeof TaskStatus];

/** FR-TRN-04. */
export const ApplicationStatus = {
  PENDING: 'PENDING',
  SHORTLISTED: 'SHORTLISTED',
  SELECTED: 'SELECTED',
  NOT_SELECTED: 'NOT_SELECTED',
  DECLINED: 'DECLINED',
  WITHDRAWN: 'WITHDRAWN',
} as const;
export type ApplicationStatus = (typeof ApplicationStatus)[keyof typeof ApplicationStatus];

/** FR-ADM-05. */
export const PaymentStatus = {
  PENDING: 'PENDING',
  PAID: 'PAID',
  FAILED: 'FAILED',
  REFUNDED: 'REFUNDED',
} as const;
export type PaymentStatus = (typeof PaymentStatus)[keyof typeof PaymentStatus];

/** FR-ADM-07: course, internship, service and contact leads. */
export const LeadStatus = {
  NEW: 'NEW',
  IN_PROGRESS: 'IN_PROGRESS',
  CLOSED: 'CLOSED',
} as const;
export type LeadStatus = (typeof LeadStatus)[keyof typeof LeadStatus];

/** FR-TRN-02. */
export const SkillLevel = {
  BEGINNER: 'BEGINNER',
  INTERMEDIATE: 'INTERMEDIATE',
  ADVANCED: 'ADVANCED',
} as const;
export type SkillLevel = (typeof SkillLevel)[keyof typeof SkillLevel];
