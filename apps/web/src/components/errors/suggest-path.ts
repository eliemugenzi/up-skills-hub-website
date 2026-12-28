/**
 * "Did you mean /courses?" on the 404 page (S5). Compares the address that
 * was not found with the site's real pages and program pages, and suggests
 * the closest one when it is only a typo away.
 */

/** Edit distance (insertions, deletions, substitutions) between two strings. */
export function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(previous[j]! + 1, current[j - 1]! + 1, previous[j - 1]! + cost);
    }
    previous = current;
  }
  return previous[b.length]!;
}

/** The path without query, hash, trailing slash or case: "/Cources/?x=1" → "/cources". */
export function normalizePath(path: string): string {
  const bare = path.split(/[?#]/)[0]!.toLowerCase().replace(/\/+$/, '');
  return bare === '' ? '/' : bare;
}

/**
 * The closest known path, or null when nothing is near enough. "Near" is at
 * most 3 edits and less than a third of the path's length, so "/cources"
 * finds "/courses" but "/xyz" does not turn into "/about".
 */
export function suggestPath(missing: string, known: readonly string[]): string | null {
  const target = normalizePath(missing);
  if (target === '/') return null;
  let best: { path: string; distance: number } | null = null;
  for (const path of known) {
    const distance = editDistance(target, path);
    if (distance === 0) continue;
    if (!best || distance < best.distance) best = { path, distance };
  }
  if (!best) return null;
  const limit = Math.min(3, Math.floor(target.length / 3));
  return best.distance <= limit ? best.path : null;
}
