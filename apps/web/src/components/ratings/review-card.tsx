import { formatDate, type ReviewCard as ReviewCardData } from '@up-skills-hub/shared';
import { Pencil } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Avatar } from '@/components/ui/avatar';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Stars } from '@/components/ui/stars';

/** T5 review card: who, which task, the stars in words, the comment and tags. */
export async function ReviewCard({
  review,
  editHref,
}: {
  review: ReviewCardData;
  /** Set while the author can still edit (48 hours). */
  editHref?: string;
}) {
  const t = await getTranslations('Ratings');
  const { rating } = review;
  return (
    <Card as="li" className="flex flex-col gap-md p-lg">
      <div className="flex items-start justify-between gap-md">
        <div className="flex min-w-0 items-center gap-md">
          <Avatar name={review.name} src={review.imageUrl} size="sm" unoptimized />
          <div className="min-w-0">
            <p className="truncate text-label text-on-surface">{review.name}</p>
            <p className="truncate text-caption text-on-surface-variant">{review.taskTitle}</p>
          </div>
        </div>
        <p className="flex shrink-0 items-center gap-xs">
          <Stars value={rating.stars} />
          <span className="sr-only">{t('starsOutOf', { stars: rating.stars })}</span>
        </p>
      </div>
      {rating.comment ? (
        <blockquote className="text-body-md text-on-surface">“{rating.comment}”</blockquote>
      ) : null}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-sm border-t border-outline pt-md">
        <ul className="flex flex-wrap gap-xs" aria-label={t('tags.legend')}>
          {rating.tags.map((tag) => (
            <li
              key={tag}
              className="rounded-full border border-outline bg-surface-alt px-sm py-0.5 text-caption text-on-surface-variant"
            >
              {t(`tags.${tag}`)}
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-sm">
          {editHref ? (
            <ButtonLink href={editHref} variant="ghost" size="compact">
              <Pencil className="size-4" strokeWidth={1.75} aria-hidden />
              {t('edit')}
            </ButtonLink>
          ) : null}
          <p className="text-caption text-on-surface-variant tabular-nums">
            {formatDate(rating.createdAt)}
          </p>
        </div>
      </div>
    </Card>
  );
}
