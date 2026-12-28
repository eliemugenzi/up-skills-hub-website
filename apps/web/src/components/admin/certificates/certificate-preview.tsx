'use client';
import { type PreviewCertificateInput } from '@up-skills-hub/shared';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { previewCertificateAction } from '@/app/admin/certificates/actions';

/** The certificate page is A4 landscape at 96 dpi. */
const PAGE_WIDTH = 1123;
const PAGE_HEIGHT = 794;

/**
 * The live preview (FR-CRT-33): the API's certificate page, the same HTML it
 * prints to PDF, shown scaled to the drawer's width. Fetched 400 ms after the
 * last change. The page runs one small script (fitting the name on one line),
 * so the frame allows scripts but nothing else: no same origin, no forms.
 */
export function CertificatePreview({ input }: { input: PreviewCertificateInput | null }) {
  const t = useTranslations('AdminCertificates.generateForm');
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.4);
  const [html, setHtml] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const key = input ? JSON.stringify(input) : null;

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setScale(entry.contentRect.width / PAGE_WIDTH);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const result = await previewCertificateAction(JSON.parse(key));
      if (cancelled) return;
      if (result.ok) {
        setHtml(result.data.html);
        setFailed(false);
      } else {
        setFailed(true);
      }
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [key]);

  return (
    <section aria-labelledby="certificate-preview-title" className="flex flex-col gap-sm">
      <h3
        id="certificate-preview-title"
        className="text-overline text-on-surface-variant uppercase"
      >
        {t('preview')}
      </h3>
      <div
        ref={box}
        className="relative w-full overflow-hidden rounded-sm border border-outline bg-surface-alt"
        style={{ height: PAGE_HEIGHT * scale }}
      >
        {key && html ? (
          <iframe
            title={t('previewTitle')}
            srcDoc={html}
            sandbox="allow-scripts"
            tabIndex={-1}
            className="pointer-events-none absolute top-0 left-0 origin-top-left border-0"
            style={{ width: PAGE_WIDTH, height: PAGE_HEIGHT, transform: `scale(${scale})` }}
          />
        ) : (
          <p className="flex h-full items-center justify-center p-lg text-center text-body-sm text-on-surface-variant">
            {failed ? t('previewFailed') : key ? t('previewLoading') : t('previewEmpty')}
          </p>
        )}
      </div>
      {key && failed && html ? (
        <p className="text-caption text-on-surface-variant">{t('previewFailed')}</p>
      ) : null}
    </section>
  );
}
