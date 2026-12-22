import 'server-only';
import createClient from 'openapi-fetch';
import type { paths } from './schema';

const apiUrl = process.env.API_URL ?? 'http://localhost:4000';

/** Public content (programs…) is cached this long, so Admin edits show within minutes. */
export const PUBLIC_CONTENT_REVALIDATE_SECONDS = 300;

/**
 * Typed API client for public, visitor-independent content. Sends no cookies
 * (the answer is the same for everyone), so Next.js can cache responses for
 * PUBLIC_CONTENT_REVALIDATE_SECONDS. Use serverApi() for anything personal.
 */
export function publicApi() {
  return createClient<paths>({
    baseUrl: apiUrl,
    requestInitExt: { next: { revalidate: PUBLIC_CONTENT_REVALIDATE_SECONDS } },
  });
}
