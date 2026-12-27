import { type ReactNode } from 'react';
import { cn } from '@/lib/cn';

/*
 * Small server-rendered SVG charts for AD8 (no chart library). Colours are
 * DESIGN.md tokens only, given in a fixed series order (primary, secondary,
 * accent): they pass the colour-blind and normal-vision separation checks;
 * every chart also has a legend or labels and a screen-reader table, so no
 * value depends on colour alone. Marks carry a <title> for a hover tooltip.
 */

export type SeriesTone = 'primary' | 'secondary' | 'accent' | 'star';

const FILL: Record<SeriesTone, string> = {
  primary: 'fill-primary',
  secondary: 'fill-secondary',
  accent: 'fill-accent',
  star: 'fill-star',
};
const STROKE: Record<SeriesTone, string> = {
  primary: 'stroke-primary',
  secondary: 'stroke-secondary',
  accent: 'stroke-accent',
  star: 'stroke-star',
};
const SWATCH: Record<SeriesTone, string> = {
  primary: 'bg-primary',
  secondary: 'bg-secondary',
  accent: 'bg-accent',
  star: 'bg-star',
};

const WIDTH = 560;
const HEIGHT = 180;
const PAD = { top: 16, right: 0, bottom: 2, left: 0 };
const innerWidth = WIDTH - PAD.left - PAD.right;
const innerHeight = HEIGHT - PAD.top - PAD.bottom;
const baseline = PAD.top + innerHeight;

/** A tidy top for the scale: at or above the largest value. */
export function niceMax(value: number): number {
  if (value <= 4) return 4;
  const step = 10 ** Math.floor(Math.log10(value));
  for (const factor of [1, 2, 2.5, 5, 10]) {
    if (factor * step >= value) return factor * step;
  }
  return 10 * step;
}

/** A bar from `bottom` up to `y`, with its top corners rounded (4px data end). */
function barPath(x: number, y: number, width: number, bottom = baseline) {
  const height = bottom - y;
  if (height <= 0 || width <= 0) return '';
  const r = Math.min(4, width / 2, height);
  return `M${x},${bottom} V${y + r} Q${x},${y} ${x + r},${y} H${x + width - r} Q${x + width},${y} ${x + width},${y + r} V${bottom} Z`;
}

export type ChartTable = {
  caption: string;
  headers: string[];
  rows: (string | number)[][];
};

/** The chart's numbers for screen readers (and anyone who prefers a table). */
function SrTable({ table }: { table: ChartTable }) {
  return (
    <table className="sr-only">
      <caption>{table.caption}</caption>
      <thead>
        <tr>
          {table.headers.map((header) => (
            <th key={header} scope="col">
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {table.rows.map((row, index) => (
          <tr key={index}>
            {row.map((cell, cellIndex) =>
              cellIndex === 0 ? (
                <th key={cellIndex} scope="row">
                  {cell}
                </th>
              ) : (
                <td key={cellIndex}>{cell}</td>
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Legend({ items }: { items: { label: string; tone: SeriesTone }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-lg gap-y-xs text-caption text-on-surface" aria-hidden>
      {items.map((item) => (
        <li key={item.label} className="inline-flex items-center gap-xs">
          <span className={cn('size-3 rounded-full', SWATCH[item.tone])} />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

/** The plot, its x labels as HTML (so they keep the caption size) and the table. */
function Frame({
  table,
  labels,
  children,
}: {
  table: ChartTable;
  labels: { label: string; strong?: boolean }[];
  children: ReactNode;
}) {
  return (
    <figure className="flex flex-col gap-xs">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="h-auto w-full" aria-hidden>
        <line
          x1={PAD.left}
          x2={WIDTH - PAD.right}
          y1={baseline}
          y2={baseline}
          className="stroke-outline"
        />
        {children}
      </svg>
      {/* One column per point, matching the plot's slots. */}
      <ol
        className="grid text-center text-caption text-on-surface-variant"
        style={{ gridTemplateColumns: `repeat(${Math.max(1, labels.length)}, minmax(0, 1fr))` }}
        aria-hidden
      >
        {labels.map((item, index) => (
          <li
            key={index}
            className={cn('truncate px-xs', item.strong && 'font-semibold text-on-surface')}
          >
            {item.label}
          </li>
        ))}
      </ol>
      <SrTable table={table} />
    </figure>
  );
}

/** The centre of slot `index` of `count`, across the plot's width. */
const slotCenter = (index: number, count: number) =>
  PAD.left + (innerWidth / Math.max(1, count)) * (index + 0.5);

export type LinePoint = { label: string; value: number | null; title: string };

/**
 * One series over time: a 2px line with 8px markers. Gaps (null) break the
 * line. `valueLabels` adds each value to its label, "Dec (4.5)" (used when
 * the colour is below 3:1 against the surface, e.g. the star colour).
 */
export function LineChart({
  points,
  table,
  tone = 'primary',
  max,
  valueLabels = false,
}: {
  points: LinePoint[];
  table: ChartTable;
  tone?: SeriesTone;
  /** Scale top; defaults to a tidy value above the largest point. */
  max?: number;
  valueLabels?: boolean;
}) {
  const top = max ?? niceMax(Math.max(0, ...points.map((point) => point.value ?? 0)));
  const x = (index: number) => slotCenter(index, points.length);
  const y = (value: number) => baseline - (value / top) * innerHeight;
  const segments: string[][] = [[]];
  points.forEach((point, index) => {
    if (point.value === null) segments.push([]);
    else segments.at(-1)!.push(`${x(index)},${y(point.value)}`);
  });
  // Long series label every other point so the words fit.
  const labelEvery = Math.ceil(points.length / 7);
  const labels = points.map((point, index) => {
    if (index % labelEvery !== 0 && index !== points.length - 1) return { label: '' };
    const value = valueLabels && point.value !== null ? ` (${point.value})` : '';
    return { label: `${point.label}${value}`, strong: index === points.length - 1 && !!value };
  });

  return (
    <Frame table={table} labels={labels}>
      <line
        x1={PAD.left}
        x2={WIDTH - PAD.right}
        y1={y(top / 2)}
        y2={y(top / 2)}
        className="stroke-outline"
        strokeDasharray="4 4"
      />
      {segments
        .filter((segment) => segment.length > 1)
        .map((segment, index) => (
          <polyline
            key={index}
            points={segment.join(' ')}
            className={cn('fill-none', STROKE[tone])}
            strokeWidth={2}
            strokeLinejoin="round"
          />
        ))}
      {points.map((point, index) =>
        point.value === null ? null : (
          <g key={index}>
            <circle
              cx={x(index)}
              cy={y(point.value)}
              r={6}
              className={cn(FILL[tone], 'stroke-surface')}
              strokeWidth={2}
            />
            {/* A larger, invisible hit area for the hover tooltip. */}
            <circle cx={x(index)} cy={y(point.value)} r={12} className="fill-transparent">
              <title>{point.title}</title>
            </circle>
          </g>
        ),
      )}
    </Frame>
  );
}

export type BarGroup = {
  label: string;
  /** One value per series, in the series order. */
  values: number[];
  title: string;
  strong?: boolean;
};

/**
 * Columns per period. One series: plain bars (the `strong` group, e.g. the
 * current month, in the series colour and the others lighter). Several:
 * side by side (`grouped`) or stacked, with a 2px surface gap between fills.
 */
export function BarChart({
  groups,
  tones,
  table,
  layout = 'grouped',
}: {
  groups: BarGroup[];
  tones: SeriesTone[];
  table: ChartTable;
  layout?: 'grouped' | 'stacked';
}) {
  const totals = groups.map((group) =>
    layout === 'stacked'
      ? group.values.reduce((sum, value) => sum + value, 0)
      : Math.max(0, ...group.values),
  );
  const top = niceMax(Math.max(0, ...totals));
  const slot = innerWidth / Math.max(1, groups.length);
  const groupWidth = Math.min(slot * 0.6, 64);
  const single = tones.length === 1;
  const h = (value: number) => (value / top) * innerHeight;

  return (
    <Frame table={table} labels={groups}>
      {groups.map((group, groupIndex) => {
        const center = slotCenter(groupIndex, groups.length);
        const left = center - groupWidth / 2;
        let stackTop = baseline;
        return (
          <g key={groupIndex}>
            <title>{group.title}</title>
            {group.values.map((value, seriesIndex) => {
              const tone = tones[seriesIndex]!;
              if (layout === 'stacked') {
                const height = h(value);
                const bottom = stackTop;
                const y = bottom - height;
                stackTop = y;
                if (height <= 0) return null;
                // A 2px surface gap above each segment below the next one.
                const gap = seriesIndex > 0 ? 2 : 0;
                const isTop = group.values.slice(seriesIndex + 1).every((rest) => rest === 0);
                return isTop ? (
                  <path
                    key={seriesIndex}
                    d={barPath(left, y, groupWidth, bottom - gap)}
                    className={FILL[tone]}
                  />
                ) : (
                  <rect
                    key={seriesIndex}
                    x={left}
                    y={y}
                    width={groupWidth}
                    height={Math.max(0, height - gap)}
                    className={FILL[tone]}
                  />
                );
              }
              const width = (groupWidth - 2 * (group.values.length - 1)) / group.values.length;
              const x = left + seriesIndex * (width + 2);
              const height = h(value);
              return (
                <path
                  key={seriesIndex}
                  d={barPath(x, baseline - height, width)}
                  className={single && !group.strong ? 'fill-primary-container' : FILL[tone]}
                />
              );
            })}
            {/* Hit area covering the whole column for the tooltip. */}
            <rect
              x={PAD.left + slot * groupIndex}
              y={PAD.top}
              width={slot}
              height={innerHeight}
              className="fill-transparent"
            />
          </g>
        );
      })}
    </Frame>
  );
}

/** Ranked horizontal bars with the count at the end (programs, skills). */
export function RankedBars({
  items,
  table,
}: {
  items: { name: string; count: number }[];
  table: ChartTable;
}) {
  const top = Math.max(1, ...items.map((item) => item.count));
  return (
    <figure className="flex flex-col">
      <ol className="flex flex-col gap-sm" aria-hidden>
        {items.map((item) => (
          <li
            key={item.name}
            className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)_2.5rem] items-center gap-md text-caption text-on-surface"
          >
            <span className="truncate" title={item.name}>
              {item.name}
            </span>
            <span className="h-2 rounded-full bg-surface-alt">
              <span
                className="block h-2 rounded-full bg-primary"
                style={{ width: `${(item.count / top) * 100}%` }}
              />
            </span>
            <span className="text-right tabular-nums">{item.count}</span>
          </li>
        ))}
      </ol>
      <SrTable table={table} />
    </figure>
  );
}
