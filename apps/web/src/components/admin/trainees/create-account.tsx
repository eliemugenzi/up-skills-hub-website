'use client';

import { UserPlus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { type PickerProgram } from '@/components/applications/program-picker';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { CreateFromRegistration, type ConfirmedRegistration } from './create-from-registration';
import { CreateManual, type LanguageChoice } from './create-manual';

type Source = 'REGISTRATION' | 'MANUAL';

/**
 * Ad2 "Create account" drawer: a trainee or intern login account, from a
 * confirmed website registration or typed in by hand (walk-ins). Either way
 * the API generates the ID and emails it with a temporary password.
 */
export function CreateAccount({
  registrations,
  programs,
  languages,
  campus,
}: {
  registrations: ConfirmedRegistration[];
  programs: PickerProgram[];
  languages: LanguageChoice[];
  campus: string;
}) {
  const t = useTranslations('AdminTrainees');
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState<Source>(registrations.length ? 'REGISTRATION' : 'MANUAL');
  // A new key on every opening starts the panels fresh.
  const [session, setSession] = useState(0);

  return (
    <>
      <Button
        type="button"
        onClick={() => {
          setSession((value) => value + 1);
          setOpen(true);
        }}
      >
        <UserPlus className="size-5" strokeWidth={1.75} aria-hidden />
        {t('createAccount')}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={t('create.title')}
        closeLabel={t('close')}
        variant="side"
      >
        <div key={session} className="flex flex-col gap-xl">
          <p className="text-body-sm text-on-surface-variant">{t('create.intro')}</p>
          <SegmentedControl<Source>
            label={t('create.sourceLabel')}
            options={[
              { value: 'REGISTRATION', label: t('create.fromRegistration') },
              { value: 'MANUAL', label: t('create.manual') },
            ]}
            value={source}
            onChange={setSource}
          />
          {source === 'REGISTRATION' ? (
            <CreateFromRegistration registrations={registrations} onCancel={() => setOpen(false)} />
          ) : (
            <CreateManual
              programs={programs}
              languages={languages}
              campus={campus}
              onCancel={() => setOpen(false)}
            />
          )}
        </div>
      </Dialog>
    </>
  );
}
