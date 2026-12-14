import createClient from 'openapi-fetch';
import type { paths } from './schema';

/**
 * Typed API client for client components. Requests go to /api/* on the web
 * origin, which next.config.ts forwards to the NestJS API, so the API's
 * httpOnly cookies are sent automatically.
 *
 * Types come from schema.d.ts: regenerate with `pnpm --filter web api:generate`
 * whenever the API contract changes.
 */
export const api = createClient<paths>({ baseUrl: '', credentials: 'include' });
