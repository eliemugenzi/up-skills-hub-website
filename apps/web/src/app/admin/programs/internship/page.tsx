import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { InternshipForm } from '@/components/admin/programs/internship-form';
import { ProgramsHeader } from '@/components/admin/programs/programs-header';
import { getAdminInternship, listAdminPrograms } from '@/lib/data/admin-programs';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('AdminPrograms.tabs');
  return { title: t('internship'), robots: { index: false, follow: false } };
}

/** AD5 Programs → Academic Internship: levels, fees, stages and areas (FR-ADM-03, FR-INT-01). */
export default async function AdminInternshipPage() {
  const [internship, programs] = await Promise.all([getAdminInternship(), listAdminPrograms()]);
  const training = programs.filter((program) => program.kind === 'TRAINING').length;
  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <ProgramsHeader active="internship" counts={{ training }} />
      <div className="max-w-form-wide">
        <InternshipForm internship={internship} />
      </div>
    </div>
  );
}
