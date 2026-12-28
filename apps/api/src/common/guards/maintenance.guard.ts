import { type CanActivate, type ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AUTH_COOKIES, ErrorCode, Role } from '@up-skills-hub/shared';
import type { Request } from 'express';
import { SettingsService } from '../../modules/settings/settings.service';
import { type AuthUser } from '../decorators/auth.decorators';
import { ApiException } from '../exceptions/api.exception';

/**
 * Paths that stay open during maintenance: health checks, the status itself,
 * the public site content (the maintenance page shows the contact details),
 * admin sign-in and session upkeep, and provider webhooks (so no payment
 * event is lost).
 */
const OPEN = [
  /^\/api\/health(\/|$)/,
  /^\/api\/status$/,
  /^\/api\/site-content$/,
  /^\/api\/auth\/(login\/admin(\/verify)?|refresh|logout|me)$/,
  /^\/api\/payments\/webhooks(\/|$)/,
];

/**
 * S5 maintenance mode: while it is on, every request but an admin's gets 503.
 * Runs after JwtAuthGuard; on public routes, where no user is loaded, it
 * reads the access cookie itself to recognise an admin.
 */
@Injectable()
export class MaintenanceGuard implements CanActivate {
  constructor(
    private readonly settings: SettingsService,
    private readonly jwt: JwtService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;
    const request = context.switchToHttp().getRequest<Request & { user?: AuthUser | null }>();
    const path = request.path;
    if (OPEN.some((pattern) => pattern.test(path))) return true;
    const maintenance = await this.settings.maintenance();
    if (!maintenance.enabled) return true;
    if ((await this.role(request)) === Role.ADMIN) return true;
    throw new ApiException(
      HttpStatus.SERVICE_UNAVAILABLE,
      ErrorCode.MAINTENANCE,
      'Up Skills Hub is being updated. Please try again soon.',
      maintenance.until ? [{ path: ['until'], message: maintenance.until }] : undefined,
    );
  }

  private async role(request: Request & { user?: AuthUser | null }): Promise<string | null> {
    if (request.user) return request.user.role;
    const token = (request.cookies as Record<string, string> | undefined)?.[
      AUTH_COOKIES.ACCESS_TOKEN
    ];
    if (!token) return null;
    try {
      const payload = await this.jwt.verifyAsync<{ role?: string }>(token);
      return payload.role ?? null;
    } catch {
      return null;
    }
  }
}
