import 'server-only';
import createClient from 'openapi-fetch';
import type { paths } from './schema';

const apiUrl = process.env.API_URL ?? 'http://localhost:4000';

/** Public content (programs…) is cached this long, so Admin edits show within minutes. */
export const PUBLIC_CONTENT_REVALIDATE_SECONDS = 300;

/** Cache tags of public content that admins edit; their actions refresh them with updateTag(). */
export const CONTENT_TAGS = {
  services: 'content:services',
  partners: 'content:partners',
  site: 'content:site',
  stories: 'content:stories',
  programs: 'content:programs',
} as const;

/**
 * Typed API client for public, visitor-independent content. Sends no cookies
 * (the answer is the same for everyone), so Next.js can cache responses for
 * PUBLIC_CONTENT_REVALIDATE_SECONDS. Pass `tags` so an admin edit can refresh
 * the cached answer at once. Use serverApi() for anything personal.
 */
export function publicApi(tags: string[] = []) {
  return createClient<paths>({
    baseUrl: apiUrl,
    requestInitExt: { next: { revalidate: PUBLIC_CONTENT_REVALIDATE_SECONDS, tags } },
  });
}
