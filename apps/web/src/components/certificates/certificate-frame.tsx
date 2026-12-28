'use client';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

/** The certificate page is A4 landscape at 96 dpi. */
const PAGE_WIDTH = 1123;
const PAGE_HEIGHT = 794;

/**
 * The holder's certificate, drawn by the API (the same page the PDF was
 * printed from) and scaled to fit its box. A revoked one is greyed out with
 * a REVOKED stamp, as in T10's design. The frame runs one small script
 * (fitting the name) but gets no same-origin rights.
 */
export function CertificateFrame({
  src,
  title,
  revoked = false,
  revokedLabel,
  className,
}: {
  src: string;
  title: string;
  revoked?: boolean;
  revokedLabel: string;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setScale(entry.contentRect.width / PAGE_WIDTH);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={box}
      className={cn('relative w-full overflow-hidden bg-surface-alt', className)}
      style={{ aspectRatio: `${PAGE_WIDTH} / ${PAGE_HEIGHT}` }}
    >
      {scale ? (
        <iframe
          title={title}
          src={src}
          sandbox="allow-scripts"
          loading="lazy"
          tabIndex={-1}
          className={cn(
            'pointer-events-none absolute top-0 left-0 origin-top-left border-0',
            revoked && 'opacity-60 grayscale',
          )}
          style={{ width: PAGE_WIDTH, height: PAGE_HEIGHT, transform: `scale(${scale})` }}
        />
      ) : null}
      {revoked ? (
        <span
          aria-hidden
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-12 rounded-md border-4 border-error bg-surface/80 px-lg py-xs text-h2-mobile font-extrabold tracking-widest text-error uppercase sm:text-h1"
        >
          {revokedLabel}
        </span>
      ) : null}
    </div>
  );
}
