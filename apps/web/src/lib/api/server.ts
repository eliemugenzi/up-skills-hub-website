import { cookies, headers } from 'next/headers';
import createClient from 'openapi-fetch';
import type { paths } from './schema';

const apiUrl = process.env.API_URL ?? 'http://localhost:4000';

/**
 * Typed API client for server components and server actions. Calls the API
 * directly and forwards the visitor's cookies so the API can authenticate
 * them. Create one per request: never share it between users.
 */
export async function serverApi() {
  const cookieHeader = (await cookies()).toString();
  const incoming = await headers();
  // Pass on the visitor's address so the API rate-limits per visitor, not per web server.
  const forwardedFor = incoming.get('x-forwarded-for') ?? incoming.get('x-real-ip');
  return createClient<paths>({
    baseUrl: apiUrl,
    headers: {
      ...(cookieHeader ? { cookie: cookieHeader } : {}),
      ...(forwardedFor ? { 'x-forwarded-for': forwardedFor } : {}),
    },
    cache: 'no-store',
  });
}
