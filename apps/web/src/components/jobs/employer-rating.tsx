import { type JobEmployer } from '@up-skills-hub/shared';
import { Star } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/cn';

/** "★ 4.8 (12)" from trainees' ratings, or "New employer" before the first one. */
export function EmployerRating({
  rating,
  className,
}: {
  rating: JobEmployer['rating'];
  className?: string;
}) {
  const t = useTranslations('Jobs.card');
  if (!rating) {
    return (
      <Badge tone="highlight" className={className}>
        {t('newEmployer')}
      </Badge>
    );
  }
  return (
    <span className={cn('inline-flex items-center gap-xs text-caption text-on-surface', className)}>
      <Star className="size-4 text-star" strokeWidth={1.75} fill="currentColor" aria-hidden />
      {t('employerRating', { average: rating.average.toFixed(1), count: rating.count })}
    </span>
  );
}
