import { type OverviewWeek } from '@up-skills-hub/shared';

const WIDTH = 640;
const HEIGHT = 220;
const PAD = { top: 16, right: 16, bottom: 28, left: 32 };

const dayMonth = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const weekLabel = (weekStart: string) => dayMonth.format(new Date(`${weekStart}T00:00:00Z`));

/** A tidy top for the y axis: 4, 5, 10, 20, 25, 50, 100… at or above the largest week. */
function niceMax(value: number): number {
  if (value <= 4) return 4;
  const step = 10 ** Math.floor(Math.log10(value));
  for (const factor of [1, 2, 2.5, 5, 10]) {
    if (factor * step >= value) return factor * step;
  }
  return 10 * step;
}

/**
 * AD1 "Registrations per week": a line over the last weeks, drawn as SVG on
 * the server. Screen readers get the same numbers as a table.
 */
export function WeeklyChart({
  weeks,
  label,
  weekHeading,
  countHeading,
}: {
  weeks: OverviewWeek[];
  label: string;
  weekHeading: string;
  countHeading: string;
}) {
  const max = niceMax(Math.max(0, ...weeks.map((week) => week.count)));
  const innerWidth = WIDTH - PAD.left - PAD.right;
  const innerHeight = HEIGHT - PAD.top - PAD.bottom;
  const x = (index: number) =>
    PAD.left + (weeks.length > 1 ? (index / (weeks.length - 1)) * innerWidth : innerWidth / 2);
  const y = (count: number) => PAD.top + innerHeight - (count / max) * innerHeight;
  const points = weeks.map((week, index) => `${x(index)},${y(week.count)}`).join(' ');
  const area = `${x(0)},${y(0)} ${points} ${x(weeks.length - 1)},${y(0)}`;
  const ticks = [0, max / 2, max];

  return (
    <figure className="flex flex-col">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="h-auto w-full"
        role="img"
        aria-label={label}
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={PAD.left}
              x2={WIDTH - PAD.right}
              y1={y(tick)}
              y2={y(tick)}
              className="stroke-outline"
              strokeDasharray={tick === 0 ? undefined : '4 4'}
            />
            <text
              x={PAD.left - 8}
              y={y(tick)}
              textAnchor="end"
              dominantBaseline="middle"
              className="fill-on-surface-variant text-caption"
            >
              {tick}
            </text>
          </g>
        ))}
        <polygon points={area} className="fill-primary/10" />
        <polyline
          points={points}
          fill="none"
          className="stroke-primary"
          strokeWidth={2.5}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {weeks.map((week, index) => (
          <g key={week.weekStart}>
            <circle
              cx={x(index)}
              cy={y(week.count)}
              r={3.5}
              className="fill-surface stroke-primary"
              strokeWidth={2}
            />
            {(weeks.length - 1 - index) % 2 === 0 ? (
              <text
                x={x(index)}
                y={HEIGHT - 8}
                textAnchor="middle"
                className="fill-on-surface-variant text-caption"
              >
                {weekLabel(week.weekStart)}
              </text>
            ) : null}
          </g>
        ))}
      </svg>
      <div className="sr-only">
        <table>
          <caption>{label}</caption>
          <thead>
            <tr>
              <th scope="col">{weekHeading}</th>
              <th scope="col">{countHeading}</th>
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week.weekStart}>
                <td>{weekLabel(week.weekStart)}</td>
                <td>{week.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
