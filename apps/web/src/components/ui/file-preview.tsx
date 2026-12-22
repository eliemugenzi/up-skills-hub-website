'use client';

import { Download } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { type ReactNode, useCallback, useState } from 'react';
import { Alert } from './alert';
import { buttonVariants } from './button';
import { Dialog } from './dialog';
import { cn } from '@/lib/cn';

const PdfPages = dynamic(() => import('./pdf-pages').then((module) => module.PdfPages), {
  ssr: false,
});

export type PreviewableType = 'image/png' | 'image/jpeg' | 'application/pdf';

/**
 * A file shown inside the app: the trigger opens a full-screen viewer with the
 * image, or the PDF's pages drawn by pdf.js, and an optional Download button.
 * Nothing opens a new tab and nothing downloads unless the person asks.
 */
export function FilePreview({
  src,
  contentType,
  title,
  downloadName,
  children,
  className,
}: {
  /** Same-origin URL of the file (served through the web app's /api rewrite). */
  src: string;
  contentType: PreviewableType;
  /** Viewer heading, e.g. "Payment proof · Aline Uwase". */
  title: string;
  /** File name used by Download. */
  downloadName: string;
  /** What the trigger button shows (thumbnail, icon, label). */
  children: ReactNode;
  className?: string;
}) {
  const t = useTranslations('FilePreview');
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const markFailed = useCallback(() => setFailed(true), []);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setFailed(false);
          setOpen(true);
        }}
        aria-haspopup="dialog"
        className={className}
      >
        {children}
      </button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={title}
        closeLabel={t('close')}
        variant="viewer"
        footer={
          <div className="flex justify-end">
            <a
              href={src}
              download={downloadName}
              className={buttonVariants({ variant: 'secondary', size: 'compact' })}
            >
              <Download className="size-5" strokeWidth={1.75} aria-hidden />
              {t('download')}
            </a>
          </div>
        }
      >
        {open ? (
          <div className="flex w-full flex-col items-center gap-lg">
            {failed ? <Alert tone="error">{t('failed')}</Alert> : null}
            {contentType === 'application/pdf' ? (
              <PdfPages src={src} title={title} onError={markFailed} />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- a private, per-request file; next/image cannot optimise it.
              <img
                src={src}
                alt={title}
                onError={markFailed}
                className={cn(
                  'h-auto max-w-full rounded-md border border-outline bg-surface',
                  failed && 'hidden',
                )}
              />
            )}
          </div>
        ) : null}
      </Dialog>
    </>
  );
}
