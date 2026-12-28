'use client';
import { Copy } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useToast } from '@/components/ui/toast';

/** T10: copies the certificate number next to it. */
export function CopyNumber({ number }: { number: string }) {
  const t = useTranslations('MyCertificates.details');
  const toast = useToast();
  return (
    <button
      type="button"
      aria-label={t('copyNumber')}
      onClick={() =>
        navigator.clipboard.writeText(number).then(
          () => toast(t('copied')),
          () => undefined,
        )
      }
      className="inline-flex size-11 shrink-0 items-center justify-center rounded-md border border-outline text-on-surface-variant hover:bg-surface-alt hover:text-on-surface focus-ring"
    >
      <Copy className="size-4" strokeWidth={1.75} aria-hidden />
    </button>
  );
}
