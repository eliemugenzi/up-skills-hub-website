'use client';

import { Check, Copy } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';

/**
 * S5: the error's reference (Next.js's digest, also written to the server
 * log next to the full error) as a chip that copies it, so someone can quote
 * it to Up Skills Hub. Shown only when there is one: errors that happen in
 * the browser have no digest.
 */
export function ErrorReference({
  digest,
  tone = 'light',
}: {
  digest?: string;
  tone?: 'light' | 'dark';
}) {
  const t = useTranslations('Errors');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  if (!digest) return null;
  const reference = `ERR-${digest}`;
  const Icon = copied ? Check : Copy;

  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard
          ?.writeText(reference)
          .then(() => setCopied(true))
          .catch(() => undefined);
      }}
      className={cn(
        'inline-flex min-h-11 max-w-full items-center gap-sm rounded-full border px-lg py-xs text-body-sm tabular-nums transition-colors',
        tone === 'dark'
          ? 'border-on-surface-inverse/25 bg-on-surface-inverse/10 text-on-surface-inverse hover:bg-on-surface-inverse/15 focus-ring-on-dark'
          : 'border-outline bg-surface text-on-surface-variant hover:bg-surface-alt focus-ring',
      )}
    >
      <span className="truncate">{t('reference', { reference })}</span>
      <Icon
        className={cn('size-4 shrink-0', tone === 'dark' ? 'text-accent-on-dark' : 'text-accent')}
        strokeWidth={1.75}
        aria-hidden
      />
      <span className="sr-only" aria-live="polite">
        {copied ? t('copied') : t('copy')}
      </span>
      {copied && (
        <span
          aria-hidden
          className={cn('text-caption', tone === 'dark' ? 'text-accent-on-dark' : 'text-accent')}
        >
          {t('copied')}
        </span>
      )}
    </button>
  );
}
