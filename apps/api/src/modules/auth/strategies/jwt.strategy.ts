import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { AUTH_COOKIES, type Role } from '@up-skills-hub/shared';
import { type Request } from 'express';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { type AuthUser } from '../../../common/decorators/auth.decorators';
import { type Env } from '../../../config/env';

interface AccessClaims {
  sub: string;
  role: Role;
  sid: string;
  pwd: boolean;
}

const fromCookie = (request: Request): string | null =>
  (request.cookies as Record<string, string> | undefined)?.[AUTH_COOKIES.ACCESS_TOKEN] ?? null;

/** Reads the access token from its httpOnly cookie. */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(config: ConfigService<Env, true>) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([fromCookie]),
      secretOrKey: config.get('JWT_ACCESS_SECRET', { infer: true }),
      algorithms: ['HS256'],
      ignoreExpiration: false,
    });
  }

  validate(claims: AccessClaims): AuthUser {
    return {
      id: claims.sub,
      role: claims.role,
      sessionId: claims.sid,
      mustChangePassword: claims.pwd,
    };
  }
}
