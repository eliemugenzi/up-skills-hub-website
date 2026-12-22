import { type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiException } from '../exceptions/api.exception';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RolesGuard } from './roles.guard';

const context = (user?: object) =>
  ({
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  }) as unknown as ExecutionContext;

const reflectorReturning = (values: Record<string, unknown>) =>
  ({ getAllAndOverride: (key: string) => values[key] }) as unknown as Reflector;

describe('RolesGuard (FR-AUTH-08)', () => {
  it('allows endpoints without @Roles', () => {
    expect(new RolesGuard(reflectorReturning({})).canActivate(context())).toBe(true);
  });

  it('allows a listed role and refuses others', () => {
    const guard = new RolesGuard(reflectorReturning({ roles: ['ADMIN'] }));
    expect(guard.canActivate(context({ role: 'ADMIN' }))).toBe(true);
    expect(() => guard.canActivate(context({ role: 'EMPLOYER' }))).toThrow(ApiException);
  });
});

describe('JwtAuthGuard.handleRequest (FR-AUTH-03)', () => {
  const user = { id: 'u', role: 'TRAINEE', sessionId: 's', mustChangePassword: true };

  it('refuses a missing user', () => {
    const guard = new JwtAuthGuard(reflectorReturning({}));
    expect(() => guard.handleRequest(null, false, null, context())).toThrow(/log in/);
  });

  it('holds users who must change their password to allowed endpoints', () => {
    const blocked = new JwtAuthGuard(reflectorReturning({}));
    expect(() => blocked.handleRequest(null, user, null, context())).toThrow(/new password/);
    const allowed = new JwtAuthGuard(reflectorReturning({ allowPasswordChange: true }));
    expect(allowed.handleRequest(null, user, null, context())).toBe(user);
  });
});
