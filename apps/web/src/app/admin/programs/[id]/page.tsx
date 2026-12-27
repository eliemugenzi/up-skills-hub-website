import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ProgramEditHeader } from '@/components/admin/programs/program-edit-header';
import { ProgramFiles } from '@/components/admin/programs/program-files';
import { ProgramAnnouncements } from '@/components/admin/programs/program-announcements';
import { ProgramForm } from '@/components/admin/programs/program-form';
import { ProgramVisibility } from '@/components/admin/programs/program-visibility';
import { getAdminProgram, listProgramAnnouncements } from '@/lib/data/admin-programs';
import { getEnrolmentInfo } from '@/lib/data/content';

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const t = await getTranslations('AdminPrograms.form');
  const program = await getAdminProgram((await params).id);
  return {
    title: program ? t('editTitle', { name: program.name }) : t('breadcrumb'),
    robots: { index: false, follow: false },
  };
}

/** AD5 program edit page (FR-ADM-03). */
export default async function EditProgramPage({ params }: { params: Params }) {
  const t = await getTranslations('AdminPrograms.form');
  const program = await getAdminProgram((await params).id);
  if (!program) notFound();
  const [{ registrationFee }, announcements] = await Promise.all([
    getEnrolmentInfo(),
    listProgramAnnouncements(program.id),
  ]);
  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <ProgramEditHeader
        title={t('editTitle', { name: program.name })}
        intro={t('editIntro', { number: program.number })}
      />
      <div className="max-w-content">
        {/* A new key resets the form when the API kept a different slug than typed. */}
        <ProgramForm
          key={`${program.slug}:${program.slugLocked}`}
          program={program}
          registrationFee={registrationFee}
          aside={
            <>
              <ProgramFiles program={program} />
              <ProgramVisibility program={program} />
            </>
          }
        />
      </div>
      <div className="max-w-content">
        <ProgramAnnouncements programId={program.id} announcements={announcements} />
      </div>
    </div>
  );
}
