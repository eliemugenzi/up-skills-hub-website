import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { ErrorCode } from '@up-skills-hub/shared';
import { IsNull, Repository } from 'typeorm';
import { ApiException } from '../../common/exceptions/api.exception';
import { type Env } from '../../config/env';
import { randomToken, sha256 } from './crypto';
import { Session } from './session.entity';

export interface SessionLimits {
  idleMinutes: number;
  rememberDays: number;
}

/** Absolute lifetime: "Remember me" sessions last `rememberDays`; others at most one day. */
export function expiryFor(remember: boolean, now: Date, limits: SessionLimits): Date {
  const ms = remember ? limits.rememberDays * 86_400_000 : 86_400_000;
  return new Date(now.getTime() + ms);
}

/** FR-AUTH-11: is the session still usable at `now`? */
export function isSessionActive(
  session: Pick<Session, 'revokedAt' | 'expiresAt' | 'remember' | 'lastUsedAt'>,
  now: Date,
  limits: SessionLimits,
): boolean {
  if (session.revokedAt || session.expiresAt <= now) return false;
  if (session.remember) return true;
  return now.getTime() - session.lastUsedAt.getTime() <= limits.idleMinutes * 60_000;
}

const sessionEnded = () =>
  new ApiException(
    HttpStatus.UNAUTHORIZED,
    ErrorCode.UNAUTHORIZED,
    'Your session has ended. Please log in again.',
  );

/** Refresh-token sessions with rotation and reuse detection. */
@Injectable()
export class SessionsService {
  private readonly limits: SessionLimits;

  constructor(
    @InjectRepository(Session) private readonly sessions: Repository<Session>,
    config: ConfigService<Env, true>,
  ) {
    this.limits = {
      idleMinutes: config.get('SESSION_IDLE_MINUTES', { infer: true }),
      rememberDays: config.get('SESSION_REMEMBER_DAYS', { infer: true }),
    };
  }

  /** Seconds the refresh cookie should live; undefined means a browser-session cookie. */
  cookieMaxAgeSeconds(remember: boolean): number | undefined {
    return remember ? this.limits.rememberDays * 86_400 : undefined;
  }

  async create(
    userId: string,
    remember: boolean,
    now = new Date(),
  ): Promise<{ session: Session; token: string }> {
    const token = randomToken();
    const session = await this.sessions.save(
      this.sessions.create({
        userId,
        remember,
        tokenHash: sha256(token),
        previousTokenHash: null,
        expiresAt: expiryFor(remember, now, this.limits),
        lastUsedAt: now,
        revokedAt: null,
      }),
    );
    return { session, token };
  }

  /**
   * Swaps a refresh token for a new one. Presenting the token that was
   * already swapped means it was copied: the whole session is revoked.
   */
  async rotate(token: string, now = new Date()): Promise<{ session: Session; token: string }> {
    const hash = sha256(token);
    const session = await this.sessions.findOneBy({ tokenHash: hash });
    if (!session) {
      const replayed = await this.sessions.findOneBy({ previousTokenHash: hash });
      if (replayed && !replayed.revokedAt)
        await this.sessions.update(replayed.id, { revokedAt: now });
      throw sessionEnded();
    }
    if (!isSessionActive(session, now, this.limits)) throw sessionEnded();

    const next = randomToken();
    session.previousTokenHash = session.tokenHash;
    session.tokenHash = sha256(next);
    session.lastUsedAt = now;
    await this.sessions.save(session);
    return { session, token: next };
  }

  async revokeByToken(token: string, now = new Date()): Promise<void> {
    await this.sessions.update(
      { tokenHash: sha256(token), revokedAt: IsNull() },
      { revokedAt: now },
    );
  }

  /** Ends every session of a user, except `keepSessionId` when given (e.g. after a password change). */
  async revokeAllForUser(userId: string, keepSessionId?: string, now = new Date()): Promise<void> {
    const query = this.sessions
      .createQueryBuilder()
      .update(Session)
      .set({ revokedAt: now })
      .where('user_id = :userId AND revoked_at IS NULL', { userId });
    if (keepSessionId) query.andWhere('id <> :keepSessionId', { keepSessionId });
    await query.execute();
  }
}
