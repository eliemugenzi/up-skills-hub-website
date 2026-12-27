import { type ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { ErrorCode } from '@up-skills-hub/shared';
import {
  ALLOW_PASSWORD_CHANGE_KEY,
  type AuthUser,
  IS_PUBLIC_KEY,
  OPTIONAL_AUTH_KEY,
} from '../decorators/auth.decorators';
import { ApiException } from '../exceptions/api.exception';

/**
 * Global guard: every endpoint needs a valid access cookie unless marked
 * @Public(). Users who must still change their password (FR-AUTH-03) are
 * held to the endpoints marked @AllowPasswordChange().
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  override async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(OPTIONAL_AUTH_KEY, targets)) {
      // Runs the JWT strategy; handleRequest lets visitors through as null.
      await (super.canActivate(context) as Promise<boolean>).catch(() => true);
      return true;
    }
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) return true;
    return (await super.canActivate(context)) as boolean;
  }

  override handleRequest<TUser = AuthUser>(
    error: unknown,
    user: TUser | false,
    _info: unknown,
    context: ExecutionContext,
  ): TUser {
    const optional = this.reflector.getAllAndOverride<boolean>(OPTIONAL_AUTH_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (optional) {
      // A visitor, a broken token or a pending password change: treat as signed out.
      const ok = !error && user && !(user as unknown as AuthUser).mustChangePassword;
      return (ok ? user : null) as TUser;
    }
    if (error || !user) {
      throw new ApiException(HttpStatus.UNAUTHORIZED, ErrorCode.UNAUTHORIZED, 'Please log in.');
    }
    const allowed = this.reflector.getAllAndOverride<boolean>(ALLOW_PASSWORD_CHANGE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if ((user as unknown as AuthUser).mustChangePassword && !allowed) {
      throw new ApiException(
        HttpStatus.FORBIDDEN,
        ErrorCode.PASSWORD_CHANGE_REQUIRED,
        'Choose a new password before you continue.',
      );
    }
    return user;
  }
}
