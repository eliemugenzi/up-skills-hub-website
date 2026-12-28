'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

const pad = (value: number) => String(value).padStart(2, '0');

/**
 * S5 "Back in 00:42:09": counts down to the expected return, and checks the
 * status every 30 seconds so the page reloads by itself once the site is
 * back. The live region announces the time once a minute, not every second.
 */
export function Countdown({ until }: { until: string | null }) {
  const t = useTranslations('Maintenance');
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    // The clock starts after hydration, so the server and browser render the same text.
    const first = setTimeout(() => setNow(Date.now()), 0);
    const tick = setInterval(() => setNow(Date.now()), 1_000);
    const check = setInterval(async () => {
      try {
        const response = await fetch('/api/status', { cache: 'no-store' });
        const { maintenance } = (await response.json()) as { maintenance: { enabled: boolean } };
        if (!maintenance.enabled) window.location.reload();
      } catch {
        // Still down: try again on the next check.
      }
    }, 30_000);
    return () => {
      clearTimeout(first);
      clearInterval(tick);
      clearInterval(check);
    };
  }, []);

  if (!until) return <p className="text-h3 text-on-surface">{t('soon')}</p>;
  const left = now === null ? null : Math.max(0, Date.parse(until) - now);
  if (left === 0) return <p className="text-h3 text-on-surface">{t('anyMinute')}</p>;
  const seconds = left === null ? 0 : Math.floor(left / 1000);
  const time = `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor((seconds % 3600) / 60))}:${pad(seconds % 60)}`;
  return (
    <>
      <p className="text-h2-mobile tabular-nums text-on-surface lg:text-h2" aria-hidden>
        {left === null ? t('soon') : t('backIn', { time })}
      </p>
      <p className="sr-only" aria-live="polite">
        {left === null ? '' : t('backInMinutes', { minutes: Math.ceil(seconds / 60) })}
      </p>
    </>
  );
}
