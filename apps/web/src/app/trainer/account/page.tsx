import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { AccountNameForm, ChangePasswordForm } from '@/components/admin/settings/account-forms';
import { getSubjectLabel } from '@/components/trainer/subject-label';
import { Card } from '@/components/ui/card';
import { getTrainerMe } from '@/lib/data/trainer';
import { updateTrainerAccountAction } from '../actions';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('TrainerArea.account');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

/** Trainer → My account: name, what they teach (set by an admin) and their password. */
export default async function TrainerAccountPage() {
  const [t, tSettings, me, label] = await Promise.all([
    getTranslations('TrainerArea.account'),
    getTranslations('AdminSettings.account'),
    getTrainerMe(),
    getSubjectLabel(),
  ]);
  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <div className="flex flex-col gap-xs">
        <h1 className="text-h2-mobile text-on-surface lg:text-h1">{t('title')}</h1>
        <p className="text-body-md text-on-surface-variant">{t('intro')}</p>
      </div>
      <div className="flex max-w-form flex-col gap-xl">
        <Card className="flex flex-col gap-lg p-lg lg:p-xl">
          <h2 className="text-h4 text-on-surface">{tSettings('profile')}</h2>
          <AccountNameForm name={me.name} email={me.email} save={updateTrainerAccountAction} />
        </Card>
        <Card className="flex flex-col gap-md p-lg lg:p-xl">
          <div className="flex flex-col gap-xs">
            <h2 className="text-h4 text-on-surface">{t('teaches')}</h2>
            <p className="text-body-sm text-on-surface-variant">{t('teachesHelp')}</p>
          </div>
          <ul className="flex flex-wrap gap-sm">
            {me.subjects.map((subject) => (
              <li
                key={`${subject.programId}-${subject.levelCode}-${subject.track}`}
                className="rounded-full bg-primary-container px-md py-xs text-label text-on-primary-container"
              >
                {label(subject)}
              </li>
            ))}
          </ul>
        </Card>
        <Card className="flex flex-col gap-lg p-lg lg:p-xl">
          <div className="flex flex-col gap-xs">
            <h2 className="text-h4 text-on-surface">{tSettings('password')}</h2>
            <p className="text-body-sm text-on-surface-variant">{tSettings('passwordIntro')}</p>
          </div>
          <ChangePasswordForm />
        </Card>
      </div>
    </div>
  );
}
