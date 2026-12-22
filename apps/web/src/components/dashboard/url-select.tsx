'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Select } from '@/components/ui/select';

/**
 * A dashboard filter as a native select: choosing puts `name` in the URL (or
 * removes it for the empty option) and goes back to the first page.
 */
export function UrlSelect({
  id,
  name,
  label,
  options,
  className,
}: {
  id: string;
  name: string;
  label: string;
  /** The first option should be the "all" choice, with value "". */
  options: { value: string; label: string }[];
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  return (
    <div className={className}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Select
        id={id}
        value={searchParams.get(name) ?? ''}
        onChange={(event) => {
          const params = new URLSearchParams(searchParams.toString());
          if (event.target.value) params.set(name, event.target.value);
          else params.delete(name);
          params.delete('page');
          const query = params.toString();
          router.replace(`${pathname}${query ? `?${query}` : ''}`, { scroll: false });
        }}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
    </div>
  );
}
