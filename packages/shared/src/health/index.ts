import { z } from 'zod';

/** GET /api/health response. */
export const healthResponseSchema = z.object({
  status: z.enum(['OK', 'ERROR']),
  database: z.enum(['UP', 'DOWN']),
  uptimeSeconds: z.number().int().nonnegative(),
});
export type HealthResponse = z.infer<typeof healthResponseSchema>;
