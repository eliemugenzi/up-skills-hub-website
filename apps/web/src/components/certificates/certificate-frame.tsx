'use client';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

/** The certificate page is A4 landscape at 96 dpi. */
const PAGE_WIDTH = 1123;
const PAGE_HEIGHT = 794;

/**
 * The holder's certificate, drawn by the API (the same page the PDF was
 * printed from) and scaled to fit its box. A revoked one carries its REVOKED
 * stamp in the page itself (T10), as its PDF does. The frame runs one small script
 * (fitting the name) but gets no same-origin rights.
 */
export function CertificateFrame({
  src,
  title,
  className,
}: {
  src: string;
  title: string;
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
          className="pointer-events-none absolute top-0 left-0 origin-top-left border-0"
          style={{ width: PAGE_WIDTH, height: PAGE_HEIGHT, transform: `scale(${scale})` }}
        />
      ) : null}
    </div>
  );
}
