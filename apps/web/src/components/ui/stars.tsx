import { Star } from 'lucide-react';
import { cn } from '@/lib/cn';

/**
 * Five stars filled to the nearest whole star (DESIGN.md: star colour).
 * Decorative: always pair it with the rating in words.
 */
export function Stars({ value, className }: { value: number; className?: string }) {
  const filled = Math.round(value);
  return (
    <span className={cn('inline-flex text-star', className)} aria-hidden>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className="size-4"
          strokeWidth={1.75}
          fill={star <= filled ? 'currentColor' : 'none'}
        />
      ))}
    </span>
  );
}
