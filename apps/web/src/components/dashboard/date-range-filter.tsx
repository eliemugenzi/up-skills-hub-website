'use client';

import { useTranslations } from 'next-intl';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

/**
 * A period of two dates (Kigali days, inclusive) put in the URL as `from` and
 * `to`, so the totals and the export follow the same period (AD6, E6).
 */
export function DateRangeFilter({
  namespace = 'AdminPayments.filters',
}: {
  namespace?: 'AdminPayments.filters' | 'EmployerPayments.period';
}) {
  const t = useTranslations(namespace);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const id = useId();
  const from = searchParams.get('from') ?? '';
  const to = searchParams.get('to') ?? '';

  const go = (next: { from: string; to: string }) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const key of ['from', 'to'] as const) {
      if (next[key]) params.set(key, next[key]);
      else params.delete(key);
    }
    params.delete('page');
    const query = params.toString();
    router.replace(`${pathname}${query ? `?${query}` : ''}`, { scroll: false });
  };

  return (
    <form
      key={`${from}|${to}`}
      className="flex flex-wrap items-end gap-sm"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        go({ from: String(data.get('from') ?? ''), to: String(data.get('to') ?? '') });
      }}
    >
      <div className="flex flex-col gap-xs">
        <label htmlFor={`${id}-from`} className="text-caption text-on-surface-variant">
          {t('from')}
        </label>
        <Input
          id={`${id}-from`}
          name="from"
          type="date"
          defaultValue={from}
          max={to || undefined}
        />
      </div>
      <div className="flex flex-col gap-xs">
        <label htmlFor={`${id}-to`} className="text-caption text-on-surface-variant">
          {t('to')}
        </label>
        <Input id={`${id}-to`} name="to" type="date" defaultValue={to} min={from || undefined} />
      </div>
      <Button type="submit" variant="secondary">
        {t('apply')}
      </Button>
      {from || to ? (
        <Button type="button" variant="ghost" onClick={() => go({ from: '', to: '' })}>
          {t('clear')}
        </Button>
      ) : null}
    </form>
  );
}
