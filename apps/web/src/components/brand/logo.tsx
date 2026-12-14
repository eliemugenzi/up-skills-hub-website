import Image from 'next/image';
import { cn } from '@/lib/cn';

const logos = {
  default: '/brand/up-skills-hub-logo.svg',
  // White version for dark backgrounds (footer, dark CTA band).
  white: '/brand/up-skills-hub-logo-white.svg',
} as const;

/**
 * The Up Skills Hub logo, served from public/brand. Never redraw or recolour
 * it; pick the `white` tone on dark backgrounds instead.
 */
export function Logo({
  tone = 'default',
  className,
  priority = false,
}: {
  tone?: keyof typeof logos;
  className?: string;
  priority?: boolean;
}) {
  return (
    <Image
      src={logos[tone]}
      alt="Up Skills Hub"
      width={1296}
      height={256}
      priority={priority}
      className={cn('h-8 w-auto', className)}
    />
  );
}
