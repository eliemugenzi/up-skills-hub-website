import { type ComponentProps, type ElementType } from 'react';
import { cn } from '@/lib/cn';

/**
 * DESIGN.md §5: white, 16px radius, 1px outline, no shadow at rest. An
 * `interactive` card lifts on hover (hover shadow and stronger border).
 */
export function Card({
  interactive = false,
  as = 'div',
  className,
  ...props
}: { interactive?: boolean; as?: 'div' | 'article' | 'li' } & ComponentProps<'div'>) {
  const Tag = as as ElementType;
  return (
    <Tag
      className={cn(
        'rounded-lg border border-outline bg-surface p-xl',
        interactive &&
          'transition-[border-color,box-shadow] duration-120 ease-out hover:border-outline-strong hover:shadow-card-hover',
        className,
      )}
      {...props}
    />
  );
}
