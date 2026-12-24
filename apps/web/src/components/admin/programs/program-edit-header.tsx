import { ChevronLeft } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';

/** AD5 edit page head: a link back to the list, the title and a line of context. */
export async function ProgramEditHeader({ title, intro }: { title: string; intro: string }) {
  const t = await getTranslations('AdminPrograms.form');
  return (
    <div className="flex flex-col gap-sm">
      <Link
        href="/admin/programs"
        className="inline-flex min-h-11 items-center gap-xs self-start rounded-sm text-label text-primary hover:text-primary-hover focus-ring"
      >
        <ChevronLeft className="size-4" strokeWidth={1.75} aria-hidden />
        {t('breadcrumb')}
      </Link>
      <h1 className="text-h2-mobile text-on-surface lg:text-h1">{title}</h1>
      <p className="max-w-prose text-body-md text-on-surface-variant">{intro}</p>
    </div>
  );
}
