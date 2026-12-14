import { ChevronDown } from 'lucide-react';
import { type ComponentProps } from 'react';
import { cn } from '@/lib/cn';
import { controlClasses } from './field';

/** Native select styled as a 48px input, so it stays accessible on every device. */
export function Select({ className, children, ...props }: ComponentProps<'select'>) {
  return (
    <div className={cn('relative', className)}>
      <select className={cn(controlClasses, 'h-12 appearance-none pr-12')} {...props}>
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-lg size-5 -translate-y-1/2 text-on-surface-variant"
        strokeWidth={1.75}
        aria-hidden
      />
    </div>
  );
}
