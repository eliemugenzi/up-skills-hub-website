'use client';

import { Search } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Input } from '@/components/ui/input';

/**
 * A dashboard search box: as the person types (after a short pause) it puts
 * `q` in the URL, so the server renders the matches and the view can be
 * shared. `resetParams` (e.g. the open row, the page) are dropped when the
 * search changes, unless they changed meanwhile.
 */
export function UrlSearch({
  id,
  label,
  placeholder,
  resetParams = [],
  className,
}: {
  id: string;
  label: string;
  placeholder: string;
  resetParams?: string[];
  /** Width of the box; the default fits a dashboard toolbar. */
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const current = searchParams.get('q') ?? '';
  const [value, setValue] = useState(current);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Follow the URL when it changes elsewhere (e.g. "Clear the filter"), during
  // render as React recommends, without undoing what is being typed.
  const [seen, setSeen] = useState(current);
  if (current !== seen) {
    setSeen(current);
    if (current !== value.trim()) setValue(current);
  }
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  function update(next: string) {
    setValue(next);
    if (timer.current) clearTimeout(timer.current);
    const before = new Map(resetParams.map((name) => [name, searchParams.get(name)]));
    timer.current = setTimeout(() => {
      // Read the URL as it is now: the person may have opened a row meanwhile.
      const params = new URLSearchParams(window.location.search);
      const q = next.trim();
      if (q) params.set('q', q);
      else params.delete('q');
      for (const [name, was] of before) if (params.get(name) === was) params.delete(name);
      const query = params.toString();
      router.replace(`${pathname}${query ? `?${query}` : ''}`, { scroll: false });
    }, 300);
  }

  return (
    <div role="search" className={className ?? 'w-full lg:w-search'}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Input
        id={id}
        type="search"
        value={value}
        onChange={(event) => update(event.target.value)}
        placeholder={placeholder}
        maxLength={100}
        autoComplete="off"
        prefix={<Search strokeWidth={1.75} aria-hidden />}
      />
    </div>
  );
}
