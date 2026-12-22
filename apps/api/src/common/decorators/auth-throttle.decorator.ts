import { Throttle } from '@nestjs/throttler';

/**
 * Stricter rate limit for login, password and sign-up endpoints (CLAUDE.md:
 * throttler on auth and public forms). Read when the request arrives, so the
 * validated AUTH_THROTTLE_LIMIT applies (e2e tests raise it).
 */
export const AuthThrottle = () =>
  Throttle({
    default: {
      limit: () => Number(process.env.AUTH_THROTTLE_LIMIT ?? 10),
      ttl: () => Number(process.env.THROTTLE_TTL_MS ?? 60_000),
    },
  });
