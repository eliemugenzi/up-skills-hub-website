import Image from 'next/image';
import { cn } from '@/lib/cn';

/**
 * The official circular badge (DESIGN.md §2), 500×500 on a white square.
 * Shown inside a circle so the white corners never show; never crop,
 * recolour or redraw it.
 */
export const EMBLEM_SRC = '/brand/up-skills-hub-emblem.jpeg';

const tones = {
  // Header and light backgrounds: emblem plus ink wordmark.
  default: {
    emblem: 'size-14',
    wordmark: 'text-h4 font-extrabold text-on-surface',
  },
  // Footer and dark sections: the badge sits on its own white disc on the
  // dark green surface, with a cream wordmark.
  inverse: {
    emblem: 'size-24 bg-surface',
    wordmark: 'text-h4 text-on-surface-inverse',
  },
} as const;

/**
 * The Up Skills Hub logo (DESIGN.md §2): the circular badge followed by the
 * "Up Skills Hub" wordmark. Never redraw or recolour the emblem; use the
 * `inverse` tone on dark backgrounds.
 */
export function Logo({
  tone = 'default',
  className,
  priority = false,
}: {
  tone?: keyof typeof tones;
  className?: string;
  priority?: boolean;
}) {
  const styles = tones[tone];
  return (
    <span className={cn('inline-flex items-center gap-sm', className)}>
      <Image
        src={EMBLEM_SRC}
        alt=""
        width={96}
        height={96}
        priority={priority}
        className={cn('shrink-0 rounded-full object-contain', styles.emblem)}
      />
      <span className={cn('leading-tight whitespace-nowrap', styles.wordmark)}>Up Skills Hub</span>
    </span>
  );
}
