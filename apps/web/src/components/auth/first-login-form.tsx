'use client';

import { useTranslations } from 'next-intl';
import { NewPasswordForm } from './new-password-form';

/** A4: the first-login password form. The server action redirects to the dashboard. */
export function FirstLoginForm({
  action,
}: {
  action: (input: unknown) => Promise<{ ok: false; message: string }>;
}) {
  const t = useTranslations('Auth.firstLogin');
  return (
    <NewPasswordForm
      submitLabel={t('submit')}
      onSubmit={(newPassword) => action({ newPassword })}
    />
  );
}
