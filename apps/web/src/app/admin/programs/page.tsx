import { Plus } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { ProgramFilters } from '@/components/admin/programs/program-filters';
import { ProgramList } from '@/components/admin/programs/program-list';
import { ProgramsHeader } from '@/components/admin/programs/programs-header';
import { buttonVariants } from '@/components/ui/button';
import { listAdminPrograms } from '@/lib/data/admin-programs';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('AdminPrograms');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

type Params = Promise<{ category?: string; status?: string; q?: string }>;

/** AD5 Programs → Training programs (FR-ADM-03). */
export default async function AdminProgramsPage({ searchParams }: { searchParams: Params }) {
  const t = await getTranslations('AdminPrograms');
  const { category = '', status = '', q = '' } = await searchParams;
  const all = (await listAdminPrograms()).filter((program) => program.kind === 'TRAINING');
  const search = q.trim().toLowerCase();
  const programs = all.filter(
    (program) =>
      (!category || program.category === category) &&
      (!status || program.published === (status === 'published')) &&
      (!search || program.name.toLowerCase().includes(search)),
  );

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <ProgramsHeader
        active="training"
        counts={{ training: all.length }}
        action={
          <Link href="/admin/programs/new" className={buttonVariants()}>
            <Plus className="size-5" strokeWidth={1.75} aria-hidden />
            {t('add')}
          </Link>
        }
      />
      <ProgramFilters category={category} status={status} q={q} />
      <ProgramList programs={programs} filtered={Boolean(category || status || search)} />
    </div>
  );
}
