import { Throttle } from '@nestjs/throttler';

/**
 * FR-CRT-42: certificate lookups on /verify, 30 a minute per visitor by
 * default, so certificate numbers (which are sequential member IDs) can't be
 * tried one after another. Read per request, so e2e tests can raise it.
 */
export const VerifyThrottle = () =>
  Throttle({
    default: {
      limit: () => Number(process.env.VERIFY_THROTTLE_LIMIT ?? 30),
      ttl: () => Number(process.env.THROTTLE_TTL_MS ?? 60_000),
    },
  });
