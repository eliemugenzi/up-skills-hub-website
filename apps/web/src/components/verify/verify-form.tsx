'use client';
import {
  CERTIFICATE_NUMBER_EXAMPLE,
  isCertificateNumber,
  normaliseCertificateNumber,
} from '@up-skills-hub/shared';
import { Camera } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { type FormEvent, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { describedBy, Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';

// The camera code loads only when someone chooses to scan.
const QrScanner = dynamic(() => import('./qr-scanner').then((module) => module.QrScanner), {
  ssr: false,
});

/**
 * S7 (FR-CRT-38): type a certificate number, or scan its QR code. Either
 * way the result opens at /verify/{number}, the same address the printed QR
 * code holds, so a result can be shared or bookmarked.
 */
export function VerifyForm({ initialNumber = '' }: { initialNumber?: string }) {
  const t = useTranslations('Verify');
  const router = useRouter();
  const [number, setNumber] = useState(initialNumber);
  const [error, setError] = useState<string | undefined>();
  const [scanning, setScanning] = useState(false);
  const [pending, startTransition] = useTransition();

  const open = (value: string) =>
    startTransition(() => router.push(`/verify/${encodeURIComponent(value)}`));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const value = normaliseCertificateNumber(number);
    if (!value) return setError(t('numberRequired'));
    if (!isCertificateNumber(value)) {
      return setError(t('numberFormat', { example: CERTIFICATE_NUMBER_EXAMPLE }));
    }
    setError(undefined);
    open(value);
  };

  if (scanning) {
    return <QrScanner onFound={open} onCancel={() => setScanning(false)} />;
  }

  const id = 'certificate-number';
  return (
    <div className="flex w-full flex-col gap-lg text-left">
      <form noValidate onSubmit={submit} className="flex flex-col gap-md">
        <Field id={id} label={t('number')} helper={t('numberHelp')} error={error}>
          <Input
            id={id}
            name="number"
            value={number}
            onChange={(event) => setNumber(event.target.value)}
            placeholder={CERTIFICATE_NUMBER_EXAMPLE}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            className="font-mono"
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy(id, { helper: true, error })}
          />
        </Field>
        <Button type="submit" disabled={pending}>
          {t('submit')}
        </Button>
      </form>
      <div className="flex items-center gap-md text-caption text-on-surface-variant uppercase">
        <span className="h-px flex-1 bg-outline" aria-hidden />
        {t('or')}
        <span className="h-px flex-1 bg-outline" aria-hidden />
      </div>
      <Button type="button" variant="secondary" onClick={() => setScanning(true)}>
        <Camera className="size-5" strokeWidth={1.75} aria-hidden />
        {t('scan')}
      </Button>
    </div>
  );
}
