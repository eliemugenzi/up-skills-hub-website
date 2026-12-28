import { AdminUserStatus, type Trainer } from '@up-skills-hub/shared';
import { getTranslations } from 'next-intl/server';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { getSubjectLabel } from '@/components/trainer/subject-label';
import { SubjectTags } from '@/components/admin/trainers/subject-tags';

const TONES = {
  [AdminUserStatus.ACTIVE]: 'success',
  [AdminUserStatus.INVITED]: 'info',
  [AdminUserStatus.DEACTIVATED]: 'neutral',
} as const;

/**
 * AD15 Trainers tab (FR-CRT-37): who reviews which program, read-only.
 * Decided 28 Dec 2026: trainers are invited and edited in Settings only.
 */
export async function TrainersOverview({ trainers }: { trainers: Trainer[] }) {
  const [t, subjectLabel] = await Promise.all([
    getTranslations('AdminCertificates.trainers'),
    getSubjectLabel(),
  ]);
  const shown = trainers.filter((trainer) => trainer.status !== AdminUserStatus.DEACTIVATED);
  return (
    <section aria-labelledby="trainers-overview" className="flex flex-col gap-lg">
      <div className="flex flex-col gap-md sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-xs">
          <h2 id="trainers-overview" className="text-h4 text-on-surface">
            {t('title')}
          </h2>
          <p className="max-w-prose text-body-sm text-on-surface-variant">{t('intro')}</p>
        </div>
        <ButtonLink href="/admin/settings#trainers" variant="secondary">
          {t('manage')}
        </ButtonLink>
      </div>
      {shown.length ? (
        <ul className="grid gap-md md:grid-cols-2">
          {shown.map((trainer) => (
            <li
              key={trainer.id}
              className="flex flex-col gap-sm rounded-lg border border-outline bg-surface p-lg"
            >
              <div className="flex items-start justify-between gap-md">
                <span className="text-label text-on-surface">{trainer.name}</span>
                <Badge tone={TONES[trainer.status]}>{t(`statuses.${trainer.status}`)}</Badge>
              </div>
              <SubjectTags labels={trainer.subjects.map(subjectLabel)} label={t('subjects')} />
              <p className="text-caption text-on-surface-variant">
                {t('people')}: {trainer.activeCount}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title={t('empty')} />
      )}
    </section>
  );
}
