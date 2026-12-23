'use client';

import { AdminUserStatus } from '@up-skills-hub/shared';
import { KeyRound, UserCheck, UserX } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { type AdminUserAction, adminUserAction } from '@/app/admin/settings/actions';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';

export type AdminUserTarget = {
  id: string;
  name: string;
  email: string;
  status: AdminUserStatus;
  isYou: boolean;
};

/**
 * AD11 actions on one staff account (FR-ADM-10): resend login details and
 * deactivate while active or invited, reactivate once deactivated. Nothing
 * for your own row: the API refuses it too, since you would lock yourself
 * out. Resend and deactivate ask for confirmation.
 */
export function AdminUserActions({ user }: { user: AdminUserTarget }) {
  const t = useTranslations('AdminSettings');
  const toast = useToast();
  const [open, setOpen] = useState<'resend' | 'deactivate' | null>(null);
  const [pending, startTransition] = useTransition();
  const values = { name: user.name, email: user.email };

  if (user.isYou) {
    return <span className="text-caption text-on-surface-variant">{t('users.yourself')}</span>;
  }

  const run = (action: AdminUserAction, success: string) =>
    startTransition(async () => {
      const result = await adminUserAction(user.id, action);
      setOpen(null);
      if (result.ok) toast(success);
      else toast(result.message, 'error');
    });

  const footer = (label: string, onConfirm: () => void, destructive = false) => (
    <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
      <Button type="button" variant="ghost" onClick={() => setOpen(null)}>
        {t('cancel')}
      </Button>
      <Button
        type="button"
        variant={destructive ? 'destructive' : 'primary'}
        disabled={pending}
        onClick={onConfirm}
      >
        {pending ? t('working') : label}
      </Button>
    </div>
  );

  if (user.status === AdminUserStatus.DEACTIVATED) {
    return (
      <Button
        type="button"
        variant="secondary"
        size="compact"
        disabled={pending}
        aria-label={t('users.reactivateFor', values)}
        onClick={() => run('reactivate', t('users.reactivated', values))}
      >
        <UserCheck className="size-4" strokeWidth={1.75} aria-hidden />
        {pending ? t('working') : t('users.reactivate')}
      </Button>
    );
  }

  return (
    <div className="flex flex-wrap gap-sm lg:justify-end">
      <Button
        type="button"
        variant="secondary"
        size="compact"
        aria-label={t('users.resendFor', values)}
        onClick={() => setOpen('resend')}
      >
        <KeyRound className="size-4" strokeWidth={1.75} aria-hidden />
        {t('users.resend')}
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="compact"
        className="text-error hover:bg-error-container"
        aria-label={t('users.deactivateFor', values)}
        onClick={() => setOpen('deactivate')}
      >
        <UserX className="size-4" strokeWidth={1.75} aria-hidden />
        {t('users.deactivate')}
      </Button>

      <Dialog
        open={open === 'resend'}
        onClose={() => setOpen(null)}
        title={t('users.resendDialog.title')}
        closeLabel={t('close')}
        footer={footer(t('users.resendDialog.confirm'), () =>
          run('resend-login', t('users.resent', values)),
        )}
      >
        <p className="text-body-md text-on-surface">{t('users.resendDialog.text', values)}</p>
      </Dialog>
      <Dialog
        open={open === 'deactivate'}
        onClose={() => setOpen(null)}
        title={t('users.deactivateDialog.title', values)}
        closeLabel={t('close')}
        footer={footer(
          t('users.deactivateDialog.confirm'),
          () => run('deactivate', t('users.deactivated', values)),
          true,
        )}
      >
        <p className="text-body-md text-on-surface">{t('users.deactivateDialog.text')}</p>
      </Dialog>
    </div>
  );
}
