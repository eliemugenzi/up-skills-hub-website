import { cn } from '@/lib/cn';

// Full class names so Tailwind can see them (no string-built classes).
const columns = {
  2: 'lg:grid-cols-2',
  3: 'lg:grid-cols-3',
  4: 'lg:grid-cols-4',
  5: 'lg:grid-cols-5',
} as const;

/**
 * DESIGN.md §6 step sequence: numbered 48px green circles joined by a dashed
 * line, each with an H4 title and one line of text. Horizontal from 1024px,
 * stacked with a vertical line on smaller screens.
 */
export function StepSequence({
  steps,
  headingLevel = 3,
  className,
}: {
  steps: { title: string; text: string }[];
  headingLevel?: 3 | 4;
  className?: string;
}) {
  const Heading = headingLevel === 3 ? 'h3' : 'h4';
  const cols = columns[Math.min(Math.max(steps.length, 2), 5) as keyof typeof columns];
  return (
    <ol className={cn('grid grid-cols-1 gap-xl', cols, className)}>
      {steps.map((step, index) => (
        <li key={step.title} className="relative flex gap-lg lg:flex-col lg:gap-md">
          {index < steps.length - 1 ? (
            <span
              aria-hidden
              className="absolute top-12 -bottom-xl left-6 border-l-2 border-dashed border-outline-strong lg:top-6 lg:-right-xl lg:bottom-auto lg:left-12 lg:border-t-2 lg:border-l-0"
            />
          ) : null}
          <span className="relative z-10 inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-h4 text-on-primary">
            {index + 1}
          </span>
          <div className="flex flex-col gap-xs pt-sm lg:pt-0">
            <Heading className="text-h4 text-on-surface">{step.title}</Heading>
            <p className="text-body-sm text-on-surface-variant">{step.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
