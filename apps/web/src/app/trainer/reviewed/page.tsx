import { CheckSquare } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { RequestQueue } from '@/components/trainer/request-queue';
import { EmptyState } from '@/components/ui/empty-state';
import { trainerReviewed } from '@/lib/data/certificate-requests';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('TrainerRequests');
  return { title: t('reviewedMetaTitle'), robots: { index: false, follow: false } };
}

/** FR-CRT-46 Reviewed: the trainer's past decisions and where each request is now. */
export default async function ReviewedPage() {
  const [t, requests] = await Promise.all([getTranslations('TrainerRequests'), trainerReviewed()]);
  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <header className="flex max-w-prose flex-col gap-xs">
        <h1 className="text-h2-mobile text-on-surface lg:text-h1">{t('reviewed.title')}</h1>
        <p className="text-body-md text-on-surface-variant">{t('reviewed.intro')}</p>
      </header>
      {requests.length ? (
        <div className="rounded-lg border border-outline bg-surface">
          <RequestQueue requests={requests} label={t('reviewed.label')} mode="reviewed" />
        </div>
      ) : (
        <EmptyState
          icon={<CheckSquare strokeWidth={1.75} aria-hidden />}
          title={t('reviewed.emptyTitle')}
          description={t('reviewed.emptyText')}
        />
      )}
    </div>
  );
}
