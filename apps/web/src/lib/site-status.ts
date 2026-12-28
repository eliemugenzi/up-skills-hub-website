import { type Maintenance } from '@up-skills-hub/shared';

const apiUrl = process.env.API_URL ?? 'http://localhost:4000';
const CACHE_MS = 10_000;
const OFF: Maintenance = { enabled: false, until: null, notes: [] };

let cached: { value: Maintenance; at: number } | null = null;

/**
 * S5: whether the site is in maintenance mode, read from the API and kept
 * for a few seconds so the proxy doesn't ask on every request. If the API
 * can't be reached the site stays open: the API turns visitors away itself.
 */
export async function maintenanceStatus(): Promise<Maintenance> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.value;
  try {
    const response = await fetch(`${apiUrl}/api/status`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(2_000),
    });
    const value = response.ok
      ? ((await response.json()) as { maintenance: Maintenance }).maintenance
      : OFF;
    cached = { value, at: Date.now() };
    return value;
  } catch {
    return cached?.value ?? OFF;
  }
}
