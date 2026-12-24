import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ProgramEditHeader } from '@/components/admin/programs/program-edit-header';
import { ProgramForm } from '@/components/admin/programs/program-form';
import { getEnrolmentInfo } from '@/lib/data/content';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('AdminPrograms.form');
  return { title: t('newTitle'), robots: { index: false, follow: false } };
}

/** AD5 Add program: saved hidden, then the edit page opens for files and publishing. */
export default async function NewProgramPage() {
  const t = await getTranslations('AdminPrograms.form');
  const { registrationFee } = await getEnrolmentInfo();
  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <ProgramEditHeader title={t('newTitle')} intro={t('newIntro')} />
      <div className="max-w-content">
        <ProgramForm program={null} registrationFee={registrationFee} />
      </div>
    </div>
  );
}
