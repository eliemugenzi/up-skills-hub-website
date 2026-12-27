import { createParamDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common';
import { type Role } from '@up-skills-hub/shared';
import { type Request } from 'express';

export const IS_PUBLIC_KEY = 'isPublic';
export const ROLES_KEY = 'roles';
export const ALLOW_PASSWORD_CHANGE_KEY = 'allowPasswordChange';

/** Opens an endpoint to visitors. Every other endpoint needs a valid access token. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const OPTIONAL_AUTH_KEY = 'optionalAuth';
/**
 * Public, but reads the signed-in user when there is one (e.g. M4 shows a
 * trainee their application). `@CurrentUser()` is then null for visitors.
 */
export const OptionalAuth = () => SetMetadata(OPTIONAL_AUTH_KEY, true);

/** Limits an endpoint to these roles (checked by RolesGuard). */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

/**
 * FR-AUTH-03: a user who must change their password can only reach endpoints
 * marked with this (who am I, set password, log out).
 */
export const AllowPasswordChange = () => SetMetadata(ALLOW_PASSWORD_CHANGE_KEY, true);

/** The access token's claims, attached to the request by the JWT strategy. */
export interface AuthUser {
  id: string;
  role: Role;
  sessionId: string;
  mustChangePassword: boolean;
}

export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  const request = context.switchToHttp().getRequest<Request & { user?: AuthUser }>();
  return request.user;
});
