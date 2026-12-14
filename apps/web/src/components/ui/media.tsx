import { ImageIcon } from 'lucide-react';
import Image from 'next/image';
import { cn } from '@/lib/cn';

const ratios = {
  '4/3': 'aspect-4/3',
  '16/9': 'aspect-video',
  '3/2': 'aspect-3/2',
  '1/1': 'aspect-square',
} as const;

/**
 * A photo from the CMS at a fixed aspect ratio. Until Up Skills Hub supplies
 * real photos (SRD §2.5), `src` is null and a neutral placeholder keeps the
 * layout intact. The alt text is used either way.
 */
export function Media({
  src,
  alt,
  ratio = '4/3',
  sizes = '(min-width: 1024px) 50vw, 100vw',
  priority = false,
  className,
}: {
  src: string | null;
  alt: string;
  ratio?: keyof typeof ratios;
  sizes?: string;
  priority?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-xl border border-outline bg-surface-alt',
        ratios[ratio],
        className,
      )}
    >
      {src ? (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          className="object-cover"
        />
      ) : (
        <div
          role="img"
          aria-label={alt}
          className="flex size-full items-center justify-center text-outline-strong"
        >
          <ImageIcon className="size-10" strokeWidth={1.75} aria-hidden />
        </div>
      )}
    </div>
  );
}
