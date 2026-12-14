import { cookies } from 'next/headers';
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
  return createClient<paths>({
    baseUrl: apiUrl,
    headers: cookieHeader ? { cookie: cookieHeader } : undefined,
    cache: 'no-store',
  });
}
