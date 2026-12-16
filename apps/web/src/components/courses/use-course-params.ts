'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useOptimistic, useTransition } from 'react';

/**
 * Reads and updates the Courses page filters in the URL. Updates replace the
 * current history entry and keep the scroll position, so filtering feels
 * instant and the page re-renders on the server with the new results.
 */
export function useCourseParams() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  // Show the new selection straight away, while the server renders the results.
  const [query, setOptimisticQuery] = useOptimistic(searchParams.toString());

  const setParam = useCallback(
    (key: string, value: string | null) => {
      const next = new URLSearchParams(query);
      if (value) next.set(key, value);
      else next.delete(key);
      // New filters show different results: start again from the first page.
      if (key !== 'page') next.delete('page');
      const nextQuery = next.toString();
      startTransition(() => {
        setOptimisticQuery(nextQuery);
        router.replace(nextQuery ? `${pathname}?${nextQuery}` : pathname, { scroll: false });
      });
    },
    [pathname, query, router, setOptimisticQuery],
  );

  const get = useCallback((key: string) => new URLSearchParams(query).get(key), [query]);
  return { get, setParam, pending };
}
