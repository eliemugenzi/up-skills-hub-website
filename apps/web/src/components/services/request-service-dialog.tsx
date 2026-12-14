'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import {
  type RequestServiceAction,
  REQUEST_SERVICE_FORM_ID,
  RequestServiceForm,
} from './request-service-form';

/**
 * P8 "Request a Service" (FR-SRV-02) as a centred dialog over the Services
 * page. The page renders it while `?request=<slug>` is in the URL; closing it
 * removes the param without scrolling, so the visitor stays where they were.
 */
export function RequestServiceDialog({
  services,
  selectedSlug,
  action,
}: {
  services: { slug: string; name: string }[];
  /** The service chosen beforehand, or '' to let the visitor choose. */
  selectedSlug: string;
  action: RequestServiceAction;
}) {
  const t = useTranslations('ServiceRequest');
  const tCommon = useTranslations('Common');
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(true);
  const [state, setState] = useState<'idle' | 'pending' | 'success'>('idle');

  function close() {
    setOpen(false);
    router.replace(pathname, { scroll: false });
  }

  const footer =
    state === 'success' ? (
      <div className="flex justify-end">
        <Button onClick={close}>{t('success.close')}</Button>
      </div>
    ) : (
      <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
        <Button variant="ghost" onClick={close}>
          {t('cancel')}
        </Button>
        <Button type="submit" form={REQUEST_SERVICE_FORM_ID} disabled={state === 'pending'}>
          {state === 'pending' ? tCommon('sending') : t('submit')}
        </Button>
      </div>
    );

  return (
    <Dialog
      open={open}
      onClose={close}
      title={t('title')}
      closeLabel={tCommon('close')}
      variant="center"
      footer={footer}
    >
      <RequestServiceForm
        services={services}
        selectedSlug={selectedSlug}
        action={action}
        onStateChange={setState}
      />
    </Dialog>
  );
}
