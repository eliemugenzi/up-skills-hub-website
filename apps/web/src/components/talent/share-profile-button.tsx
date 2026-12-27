'use client';

import { Check, Share2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

/** M2's share button: the phone's share sheet when there is one, otherwise copies the link. */
export function ShareProfileButton({ name }: { name: string }) {
  const t = useTranslations('Talent.profile');
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = window.location.href;
    if (navigator.share) {
      await navigator.share({ title: name, url }).catch(() => undefined);
      return;
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  }

  return (
    <>
      <button
        type="button"
        onClick={share}
        aria-label={t('share')}
        title={t('share')}
        className="inline-flex size-12 shrink-0 items-center justify-center rounded-md border border-outline bg-surface text-on-surface hover:bg-surface-alt focus-ring"
      >
        {copied ? (
          <Check className="size-5 text-success" strokeWidth={1.75} aria-hidden />
        ) : (
          <Share2 className="size-5" strokeWidth={1.75} aria-hidden />
        )}
      </button>
      <span role="status" className="sr-only">
        {copied ? t('shared') : ''}
      </span>
    </>
  );
}
