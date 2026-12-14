import { ChevronDown } from 'lucide-react';
import { type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type AccordionItem = { id: string; title: ReactNode; content: ReactNode };

/**
 * Expandable question-and-answer list (FAQ). Built on native <details> and
 * <summary>, so it works with the keyboard and screen readers without
 * JavaScript. `defaultOpen` lists the ids that start open.
 */
export function Accordion({
  items,
  defaultOpen = [],
  className,
}: {
  items: AccordionItem[];
  defaultOpen?: string[];
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col gap-md', className)}>
      {items.map((item) => (
        <details
          key={item.id}
          open={defaultOpen.includes(item.id)}
          className="group rounded-lg border border-outline bg-surface"
        >
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-md rounded-lg p-lg text-h4 text-on-surface focus-ring sm:p-xl [&::-webkit-details-marker]:hidden">
            <span>{item.title}</span>
            <ChevronDown
              className="size-5 shrink-0 text-primary transition-transform duration-160 ease-out group-open:rotate-180 motion-reduce:transition-none"
              strokeWidth={1.75}
              aria-hidden
            />
          </summary>
          <div className="mx-lg border-t border-outline pt-md pb-lg text-body-sm text-on-surface-variant sm:mx-xl sm:pb-xl">
            {item.content}
          </div>
        </details>
      ))}
    </div>
  );
}
