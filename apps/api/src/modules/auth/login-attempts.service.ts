import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ErrorCode, LOGIN_LOCK_MINUTES, LOGIN_MAX_ATTEMPTS } from '@up-skills-hub/shared';
import { In, Repository } from 'typeorm';
import { ApiException } from '../../common/exceptions/api.exception';
import { LoginAttempt } from './login-attempt.entity';

const LOCK_MS = LOGIN_LOCK_MINUTES * 60_000;

export type AttemptState = Pick<LoginAttempt, 'failedCount' | 'lockedUntil' | 'updatedAt'>;

/**
 * FR-AUTH-07 rule, kept pure for unit tests: failures within the lock window
 * add up; the 5th locks the identifier for 15 minutes; a quiet window or an
 * expired lock starts the count again.
 */
export function afterFailure(
  previous: AttemptState | null,
  now: Date,
): { failedCount: number; lockedUntil: Date | null } {
  const stale =
    !previous ||
    now.getTime() - previous.updatedAt.getTime() > LOCK_MS ||
    (previous.lockedUntil !== null && previous.lockedUntil <= now);
  const failedCount = (stale ? 0 : previous.failedCount) + 1;
  return {
    failedCount,
    lockedUntil: failedCount >= LOGIN_MAX_ATTEMPTS ? new Date(now.getTime() + LOCK_MS) : null,
  };
}

export function minutesLeft(lockedUntil: Date, now: Date): number {
  return Math.max(1, Math.ceil((lockedUntil.getTime() - now.getTime()) / 60_000));
}

/** Failed-login bookkeeping per typed identifier, e.g. "trainee:USH-2026-0042". */
@Injectable()
export class LoginAttemptsService {
  constructor(
    @InjectRepository(LoginAttempt) private readonly attempts: Repository<LoginAttempt>,
  ) {}

  /** Throws ACCOUNT_LOCKED while the identifier is locked. */
  async assertNotLocked(identifier: string, now = new Date()): Promise<void> {
    const row = await this.attempts.findOneBy({ identifier });
    if (row?.lockedUntil && row.lockedUntil > now) throw this.locked(row.lockedUntil, now);
  }

  /** Counts a failure and throws INVALID_CREDENTIALS (with attempts left) or ACCOUNT_LOCKED. */
  async fail(identifier: string, message: string, now = new Date()): Promise<never> {
    const previous = await this.attempts.findOneBy({ identifier });
    const next = afterFailure(previous, now);
    await this.attempts.save({ identifier, ...next, updatedAt: now });
    if (next.lockedUntil) throw this.locked(next.lockedUntil, now);
    throw new ApiException(HttpStatus.UNAUTHORIZED, ErrorCode.INVALID_CREDENTIALS, message, {
      attemptsLeft: LOGIN_MAX_ATTEMPTS - next.failedCount,
    });
  }

  async clear(...identifiers: string[]): Promise<void> {
    if (identifiers.length) await this.attempts.delete({ identifier: In(identifiers) });
  }

  private locked(until: Date, now: Date): ApiException {
    const retryAfterMinutes = minutesLeft(until, now);
    return new ApiException(
      HttpStatus.TOO_MANY_REQUESTS,
      ErrorCode.ACCOUNT_LOCKED,
      `Too many failed attempts. Try again in ${retryAfterMinutes} minutes or reset your password.`,
      { retryAfterMinutes },
    );
  }
}
