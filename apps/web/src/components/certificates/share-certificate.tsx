'use client';
import { CertificateStatus, formatDate, type MyCertificate } from '@up-skills-hub/shared';
import { CircleCheck, Copy, Mail, MessageCircle, Share2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/cn';
import { linkedInHref, programName } from './certificate-format';

/**
 * FR-CRT-28 Share: the verification link to copy, LinkedIn's "Add to
 * profile", WhatsApp and email, and what a verifier will see. Only for a
 * valid certificate (FR-CRT-30): the trigger is disabled once revoked.
 */
export function ShareCertificate({
  certificate,
  variant = 'ghost',
  block = false,
}: {
  certificate: MyCertificate;
  variant?: 'ghost' | 'secondary';
  block?: boolean;
}) {
  const t = useTranslations('MyCertificates');
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const program = programName(certificate.programLabel);
  const revoked = certificate.status === CertificateStatus.REVOKED;
  const message = t('share.message', { program, url: certificate.verifyUrl });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(certificate.verifyUrl);
      toast(t('share.copied'));
    } catch {
      toast(t('share.copyFailed'), 'error');
    }
  };

  const linkButton = cn(buttonVariants({ variant: 'secondary' }), 'w-full');
  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={block ? undefined : 'compact'}
        className={block ? 'w-full' : undefined}
        disabled={revoked}
        title={revoked ? t('actions.revokedHint') : undefined}
        aria-label={t('actions.shareLabel', { program })}
        onClick={() => setOpen(true)}
      >
        <Share2 className="size-4" strokeWidth={1.75} aria-hidden />
        {t('actions.share')}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={t('share.title')}
        closeLabel={t('share.close')}
      >
        <div className="flex flex-col gap-lg">
          <div className="flex flex-col gap-xs">
            <label htmlFor="share-link" className="text-label text-on-surface">
              {t('share.link')}
            </label>
            <div className="flex gap-sm">
              <Input
                id="share-link"
                readOnly
                value={certificate.verifyUrl}
                className="min-w-0 flex-1 font-mono text-body-sm"
                onFocus={(event) => event.currentTarget.select()}
              />
              <Button type="button" onClick={copy}>
                <Copy className="size-4" strokeWidth={1.75} aria-hidden />
                {t('share.copy')}
              </Button>
            </div>
          </div>
          <div className="flex flex-col gap-sm">
            <h3 className="text-label text-on-surface">{t('share.direct')}</h3>
            <a
              href={linkedInHref(certificate)}
              target="_blank"
              rel="noopener noreferrer"
              className={linkButton}
            >
              {t('share.linkedin')}
            </a>
            <div className="grid gap-sm sm:grid-cols-2">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(message)}`}
                target="_blank"
                rel="noopener noreferrer"
                className={linkButton}
              >
                <MessageCircle className="size-4" strokeWidth={1.75} aria-hidden />
                {t('share.whatsapp')}
              </a>
              <a
                href={`mailto:?subject=${encodeURIComponent(t('share.emailSubject'))}&body=${encodeURIComponent(message)}`}
                className={linkButton}
              >
                <Mail className="size-4" strokeWidth={1.75} aria-hidden />
                {t('share.email')}
              </a>
            </div>
          </div>
          <div className="flex flex-col gap-sm">
            <h3 className="text-overline text-on-surface-variant uppercase">
              {t('share.preview')}
            </h3>
            <div className="flex items-start justify-between gap-md rounded-md border border-outline bg-surface-alt p-md">
              <div className="flex min-w-0 flex-col gap-xs">
                <span className="text-label text-on-surface">{certificate.recipientName}</span>
                <span className="text-caption text-on-surface-variant">
                  {certificate.programLabel}
                </span>
                <span className="text-caption text-on-surface-variant">
                  {t('issued', { date: formatDate(certificate.issueDate) })}
                </span>
              </div>
              <Badge tone="success" className="gap-xs">
                <CircleCheck className="size-4" strokeWidth={1.75} aria-hidden />
                {t('statuses.VALID')}
              </Badge>
            </div>
          </div>
        </div>
      </Dialog>
    </>
  );
}
