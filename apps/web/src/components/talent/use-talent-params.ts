'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useOptimistic, useTransition } from 'react';

/**
 * Reads and updates Browse Talent's filters in the URL. Like the Courses
 * page, updates replace the history entry, keep the scroll position and go
 * back to page 1; `skill` can be repeated.
 */
export function useTalentParams() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [query, setOptimisticQuery] = useOptimistic(searchParams.toString());

  const navigate = useCallback(
    (next: URLSearchParams) => {
      next.delete('page');
      const nextQuery = next.toString();
      startTransition(() => {
        setOptimisticQuery(nextQuery);
        router.replace(nextQuery ? `${pathname}?${nextQuery}` : pathname, { scroll: false });
      });
    },
    [pathname, router, setOptimisticQuery],
  );

  const setParam = useCallback(
    (key: string, value: string | null) => {
      const next = new URLSearchParams(query);
      if (value) next.set(key, value);
      else next.delete(key);
      navigate(next);
    },
    [navigate, query],
  );

  const toggle = useCallback(
    (key: string, value: string) => {
      const next = new URLSearchParams(query);
      const values = next.getAll(key);
      next.delete(key);
      for (const kept of values.filter((item) => item !== value)) next.append(key, kept);
      if (!values.includes(value)) next.append(key, value);
      navigate(next);
    },
    [navigate, query],
  );

  /** Clears the filters but keeps the sort order. */
  const clear = useCallback(() => {
    const next = new URLSearchParams();
    const sort = new URLSearchParams(query).get('sort');
    if (sort) next.set('sort', sort);
    navigate(next);
  }, [navigate, query]);

  const params = new URLSearchParams(query);
  return {
    get: (key: string) => params.get(key),
    getAll: (key: string) => params.getAll(key),
    setParam,
    toggle,
    clear,
    pending,
  };
}
