import { Download } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { type ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/cn';

export type Delta =
  { kind: 'percent'; value: number | null } | { kind: 'points'; value: number | null };

/**
 * One AD8 card: title, the headline figure, the change against the previous
 * period, its own CSV download, and the chart.
 */
export async function ReportCard({
  title,
  headline,
  delta,
  downloadHref,
  children,
}: {
  title: string;
  headline: ReactNode;
  delta?: Delta;
  downloadHref: string;
  children: ReactNode;
}) {
  const t = await getTranslations('AdminReports');
  const id = `report-${title.toLowerCase().replaceAll(/[^a-z]+/g, '-')}`;
  return (
    <article
      aria-labelledby={id}
      className="flex flex-col gap-lg rounded-lg border border-outline bg-surface p-lg sm:p-xl"
    >
      <div className="flex items-start justify-between gap-md">
        <div className="flex flex-col gap-xs">
          <h2 id={id} className="text-h3 text-on-surface">
            {title}
          </h2>
          <div className="flex flex-wrap items-center gap-sm">
            <p className="text-h2 text-on-surface tabular-nums">{headline}</p>
            {delta ? <DeltaBadge delta={delta} /> : null}
          </div>
        </div>
        <a
          href={downloadHref}
          download
          aria-label={t('download', { report: title })}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-md border border-outline text-on-surface-variant hover:bg-surface-alt hover:text-primary focus-ring"
        >
          <Download className="size-5" strokeWidth={1.75} aria-hidden />
        </a>
      </div>
      {children}
    </article>
  );
}

async function DeltaBadge({ delta }: { delta: Delta }) {
  const t = await getTranslations('AdminReports.delta');
  const { value } = delta;
  if (value === null) return <Badge tone="neutral">{t('new')}</Badge>;
  if (value === 0) return <Badge tone="neutral">{t('same')}</Badge>;
  const up = value > 0;
  const abs = Math.abs(value);
  const text =
    delta.kind === 'points'
      ? t(up ? 'upPoints' : 'downPoints', { value: abs.toFixed(1) })
      : t(up ? 'up' : 'down', { value: abs });
  // Direction is in the words (+ / −); the tone only echoes it.
  return (
    <Badge tone={up ? 'success' : 'warning'} className={cn('tabular-nums')}>
      {text}
    </Badge>
  );
}
