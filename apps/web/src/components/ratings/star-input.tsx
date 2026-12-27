'use client';

import { STAR_LABELS } from '@up-skills-hub/shared';
import { Star } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { cn } from '@/lib/cn';

/**
 * 1–5 star picker (FR-HIR-05): five native radios drawn as stars, so arrow
 * keys, Tab and screen readers work as for any radio group. The word under
 * the stars ("Excellent") names the choice, not only its colour.
 */
export function StarInput({
  value,
  onChange,
  error,
  name = 'stars',
}: {
  value: number | undefined;
  onChange: (stars: number) => void;
  error?: string;
  name?: string;
}) {
  const t = useTranslations('Ratings.stars');
  const id = useId();
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? value ?? 0;
  return (
    <fieldset
      className="flex flex-col items-center gap-xs"
      aria-describedby={error ? `${id}-error` : undefined}
    >
      <legend className="sr-only">{t('legend')}</legend>
      <div className="flex" onMouseLeave={() => setHover(null)}>
        {[1, 2, 3, 4, 5].map((stars) => (
          <label
            key={stars}
            htmlFor={`${id}-${stars}`}
            onMouseEnter={() => setHover(stars)}
            className="relative inline-flex size-12 cursor-pointer items-center justify-center rounded-full has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
          >
            <input
              id={`${id}-${stars}`}
              type="radio"
              name={name}
              value={stars}
              checked={value === stars}
              onChange={() => onChange(stars)}
              className="sr-only"
            />
            <span className="sr-only">{t('star', { count: stars })}</span>
            <Star
              aria-hidden
              strokeWidth={1.75}
              fill={stars <= shown ? 'currentColor' : 'none'}
              className={cn(
                'size-9 transition-colors duration-120 ease-out',
                stars <= shown ? 'text-star' : 'text-outline-strong',
              )}
            />
          </label>
        ))}
      </div>
      <p className="min-h-6 text-label text-on-surface" aria-live="polite">
        {shown ? t(STAR_LABELS[shown]!) : ''}
      </p>
      {error ? (
        <p id={`${id}-error`} className="text-caption text-error">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
