import { getTranslations } from 'next-intl/server';

const hourInKigali = new Intl.DateTimeFormat('en-GB', {
  hour: 'numeric',
  hourCycle: 'h23',
  timeZone: 'Africa/Kigali',
});
const longDate = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Africa/Kigali',
});

/** Morning until noon, afternoon until 6 pm, then evening, on the Kigali clock. */
export function partOfDay(now: Date = new Date()): 'morning' | 'afternoon' | 'evening' {
  const hour = Number(hourInKigali.format(now));
  return hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
}

/** The dashboards' "Good morning, Aline" heading with today's date in Kigali. */
export async function DashboardGreeting({ name, now = new Date() }: { name: string; now?: Date }) {
  const t = await getTranslations('DashboardHome');
  const firstName = name.trim().split(/\s+/)[0] ?? name;
  return (
    <div className="flex flex-col gap-xs">
      <h1 className="text-h2-mobile text-on-surface lg:text-h1">
        {t(`greeting.${partOfDay(now)}`, { name: firstName })}
      </h1>
      <p className="text-body-sm text-on-surface-variant">{longDate.format(now)}</p>
    </div>
  );
}
