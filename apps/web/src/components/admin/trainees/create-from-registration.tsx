'use client';

import { type MemberKind, formatPhone } from '@up-skills-hub/shared';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { createAccountAction } from '@/app/admin/registrations/actions';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { Field } from '@/components/ui/field';
import { KIND_TONES } from './trainee-format';

export type ConfirmedRegistration = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  track: MemberKind;
  choices: string;
};

/** "From a registration": picks a confirmed registration and creates its account (FR-ADM-07). */
export function CreateFromRegistration({
  registrations,
  onCancel,
}: {
  registrations: ConfirmedRegistration[];
  onCancel: () => void;
}) {
  const t = useTranslations('AdminTrainees');
  const [id, setId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const chosen = registrations.find((registration) => registration.id === id);

  if (!registrations.length && !done) {
    return (
      <div className="flex flex-col items-start gap-md">
        <Alert tone="info">{t('create.noRegistrations')}</Alert>
        <Link
          href="/admin/registrations?status=confirmed"
          className={buttonVariants({ variant: 'secondary' })}
        >
          {t('create.goToRegistrations')}
        </Link>
      </div>
    );
  }

  const create = () =>
    startTransition(async () => {
      if (!chosen) return;
      setError(null);
      const result = await createAccountAction(chosen.id);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setId('');
      setDone(
        result.data.created
          ? t('create.createdFromRegistration', { memberId: result.data.memberId })
          : t('create.programsAdded', { memberId: result.data.memberId }),
      );
    });

  return (
    <div className="flex flex-col gap-xl">
      {done ? (
        <Alert tone="success">
          <span role="status">{done}</span>
        </Alert>
      ) : null}
      {error ? <Alert tone="error">{error}</Alert> : null}
      {registrations.length ? (
        <Field id="confirmed-registration" label={t('create.registration')} required>
          <Combobox
            id="confirmed-registration"
            options={registrations.map((registration) => ({
              value: registration.id,
              label: `${registration.fullName} — ${registration.choices}`,
            }))}
            value={id}
            onChange={(value) => {
              setId(value);
              setDone(null);
            }}
            placeholder={t('create.registrationPlaceholder')}
            noResultsText={t('create.noMatch')}
          />
        </Field>
      ) : null}

      {chosen ? (
        <dl className="grid gap-md rounded-lg border border-outline bg-surface-alt p-lg sm:grid-cols-2">
          <div className="flex flex-col gap-xs sm:col-span-2">
            <dt className="text-caption text-on-surface-variant">{t('create.fullName')}</dt>
            <dd className="flex flex-wrap items-center gap-sm text-body-md text-on-surface">
              {chosen.fullName}
              <Badge tone={KIND_TONES[chosen.track]}>{t(`kind.${chosen.track}`)}</Badge>
            </dd>
          </div>
          <div className="flex flex-col gap-xs">
            <dt className="text-caption text-on-surface-variant">{t('create.email')}</dt>
            <dd className="text-body-md break-words text-on-surface">{chosen.email}</dd>
          </div>
          <div className="flex flex-col gap-xs">
            <dt className="text-caption text-on-surface-variant">{t('create.phone')}</dt>
            <dd className="text-body-md text-on-surface">{formatPhone(chosen.phone)}</dd>
          </div>
          <div className="flex flex-col gap-xs sm:col-span-2">
            <dt className="text-caption text-on-surface-variant">{t('columns.programs')}</dt>
            <dd className="text-body-md text-on-surface">{chosen.choices}</dd>
          </div>
          <p className="text-caption text-on-surface-variant sm:col-span-2">{t('create.idNote')}</p>
        </dl>
      ) : null}

      <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" onClick={onCancel}>
          {t('create.cancel')}
        </Button>
        <Button type="button" disabled={!chosen || pending} onClick={create}>
          {pending ? t('create.creating') : t('create.submit')}
        </Button>
      </div>
    </div>
  );
}
