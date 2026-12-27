import { type Applicant } from '@up-skills-hub/shared';
import { Star } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Badge } from '@/components/ui/badge';

/** "★ 4.9 (14) · 14 tasks", or "New talent · 0 tasks" before any rating. */
export async function ApplicantRating({ trainee }: { trainee: Applicant['trainee'] }) {
  const t = await getTranslations('Applicants');
  const tasks = t('tasks', { count: trainee.completedTasks });
  if (!trainee.rating) {
    return (
      <Badge tone="growth" className="h-6 self-start">
        {t('newTalent')} · {tasks}
      </Badge>
    );
  }
  return (
    <p className="inline-flex items-center gap-xs text-caption text-on-surface">
      <Star className="size-4 text-star" strokeWidth={1.75} fill="currentColor" aria-hidden />
      <span>
        {t('rating', {
          average: trainee.rating.average.toFixed(1),
          count: trainee.rating.count,
        })}
      </span>
      <span aria-hidden>·</span>
      <span>{tasks}</span>
    </p>
  );
}
