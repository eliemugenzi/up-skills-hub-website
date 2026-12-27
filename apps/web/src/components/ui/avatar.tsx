import Image from 'next/image';
import { cn } from '@/lib/cn';

const sizes = {
  sm: 'size-10 text-caption',
  md: 'size-12 text-label',
  lg: 'size-18 text-h4',
  xl: 'size-30 text-h3',
} as const;
const pixels = { sm: 40, md: 48, lg: 72, xl: 120 } as const;

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

/** Circular profile photo (DESIGN.md §5), falling back to initials when there is no photo. */
export function Avatar({
  name,
  src,
  size = 'md',
  className,
  unoptimized,
}: {
  name: string;
  src: string | null;
  size?: keyof typeof sizes;
  className?: string;
  /** For private files the image optimiser cannot fetch (it has no cookies). */
  unoptimized?: boolean;
}) {
  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-container font-semibold text-on-primary-container',
        sizes[size],
        className,
      )}
    >
      {src ? (
        <Image
          src={src}
          alt={name}
          width={pixels[size]}
          height={pixels[size]}
          unoptimized={unoptimized}
          className="size-full object-cover"
        />
      ) : (
        <span aria-hidden>{initials(name)}</span>
      )}
      {src ? null : <span className="sr-only">{name}</span>}
    </span>
  );
}
