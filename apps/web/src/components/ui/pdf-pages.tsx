'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

type State = { status: 'loading' } | { status: 'ready'; pages: number } | { status: 'failed' };

/**
 * Draws every page of a PDF into canvases with pdf.js, at the width of its
 * container, so a PDF reads the same in every browser (phones included)
 * instead of depending on the browser's own viewer or download setting.
 * pdf.js is loaded only when a PDF is opened.
 */
export function PdfPages({
  src,
  title,
  onError,
}: {
  src: string;
  /** Names the document for screen readers: "Payment proof, page 1 of 2". */
  title: string;
  onError?: () => void;
}) {
  const t = useTranslations('FilePreview');
  const container = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    const holder = container.current;
    if (!holder) return;
    let destroy: (() => void) | undefined;

    (async () => {
      const pdfjs = await import('pdfjs-dist');
      pdfjs.GlobalWorkerOptions.workerSrc ||= new URL(
        'pdfjs-dist/build/pdf.worker.min.mjs',
        import.meta.url,
      ).toString();
      const task = pdfjs.getDocument({ url: src, withCredentials: true });
      destroy = () => void task.destroy();
      const pdf = await task.promise;
      if (cancelled) return;

      const width = holder.clientWidth;
      const ratio = window.devicePixelRatio || 1;
      holder.replaceChildren();
      for (let number = 1; number <= pdf.numPages; number += 1) {
        const page = await pdf.getPage(number);
        if (cancelled) return;
        const viewport = page.getViewport({
          scale: (width / page.getViewport({ scale: 1 }).width) * ratio,
        });
        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.style.width = '100%';
        canvas.setAttribute('role', 'img');
        canvas.setAttribute(
          'aria-label',
          `${title}, ${t('page', { page: number, pages: pdf.numPages })}`,
        );
        canvas.className = 'rounded-md border border-outline bg-surface';
        holder.append(canvas);
        await page.render({ canvas, viewport }).promise;
      }
      if (!cancelled) setState({ status: 'ready', pages: pdf.numPages });
    })().catch((error: unknown) => {
      if (cancelled) return;
      console.error('PDF preview failed', error);
      setState({ status: 'failed' });
      onError?.();
    });

    return () => {
      cancelled = true;
      destroy?.();
    };
  }, [src, title, t, onError]);

  return (
    <div aria-busy={state.status === 'loading'} className="flex w-full flex-col gap-md">
      {state.status === 'loading' ? (
        <p role="status" className="py-3xl text-center text-body-md text-on-surface-variant">
          {t('loading')}
        </p>
      ) : null}
      <div ref={container} className="flex w-full flex-col gap-lg" />
    </div>
  );
}
