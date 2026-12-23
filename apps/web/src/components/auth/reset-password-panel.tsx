'use client';

import { CircleCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { ButtonLink } from '@/components/ui/button';
import { IconCircle } from '@/components/ui/icon-circle';
import { NewPasswordForm } from './new-password-form';

type Result = { ok: true } | { ok: false; message: string };

/** A3 "Set a new password" (FR-AUTH-06), then a confirmation with a link to log in. */
export function ResetPasswordPanel({
  token,
  action,
  loginHref = '/login',
}: {
  token: string;
  action: (input: unknown) => Promise<Result>;
  /** Where "Go to login" leads: /admin/login for staff. */
  loginHref?: string;
}) {
  const t = useTranslations('Auth.reset');
  const [done, setDone] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (done) heading.current?.focus();
  }, [done]);

  if (done) {
    return (
      <div className="flex flex-col items-start gap-lg">
        <IconCircle tone="success">
          <CircleCheck strokeWidth={1.75} aria-hidden />
        </IconCircle>
        <h1 ref={heading} tabIndex={-1} className="rounded-sm text-h3 text-on-surface focus-ring">
          {t('doneTitle')}
        </h1>
        <p className="text-body-md text-on-surface-variant">{t('doneText')}</p>
        <ButtonLink href={loginHref} fullWidth>
          {t('goToLogin')}
        </ButtonLink>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-xl">
      <div className="flex flex-col gap-xs">
        <h1 className="text-h2-mobile text-on-surface lg:text-h2">{t('title')}</h1>
        <p className="text-body-md text-on-surface-variant">{t('intro')}</p>
      </div>
      <NewPasswordForm
        submitLabel={t('submit')}
        onSubmit={async (newPassword) => {
          const result = await action({ token, newPassword });
          if (result.ok) setDone(true);
          return result;
        }}
      />
    </div>
  );
}
