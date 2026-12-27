'use client';

import { REVIEW_HIDE_REASONS, type ReviewHideReason } from '@up-skills-hub/shared';
import { Eye, EyeOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { hideReviewAction, restoreReviewAction } from '@/app/admin/disputes/actions';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';

/**
 * AD14 review card actions (FR-ADM-06): hide with a reason, or restore. The
 * stars and words are never edited.
 */
export function ReviewModeration({
  reviewId,
  raterName,
  hidden,
}: {
  reviewId: string;
  raterName: string;
  hidden: boolean;
}) {
  const t = useTranslations('AdminDisputes.reviews');
  const toast = useToast();
  const [reason, setReason] = useState<ReviewHideReason | ''>('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const selectId = `hide-reason-${reviewId}`;

  if (hidden) {
    return (
      <Button
        type="button"
        variant="secondary"
        size="compact"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await restoreReviewAction(reviewId);
            if (result.ok) toast(t('restored'));
            else toast(result.message, 'error');
          })
        }
      >
        <Eye className="size-4" strokeWidth={1.75} aria-hidden />
        {t('restore')}
      </Button>
    );
  }

  const hide = () => {
    if (!reason) {
      setError(t('chooseReason'));
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await hideReviewAction(reviewId, { reason });
      if (result.ok) toast(t('hidden'));
      else toast(result.message, 'error');
    });
  };

  return (
    <div className="flex flex-col gap-xs">
      <div className="flex flex-col gap-sm sm:flex-row sm:items-center">
        <label htmlFor={selectId} className="sr-only">
          {t('reasonLabel', { rater: raterName })}
        </label>
        <Select
          id={selectId}
          value={reason}
          onChange={(event) => {
            setReason(event.target.value as ReviewHideReason | '');
            setError(null);
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${selectId}-error` : undefined}
          className="sm:w-64"
        >
          <option value="">{t('reasonPlaceholder')}</option>
          {REVIEW_HIDE_REASONS.map((value) => (
            <option key={value} value={value}>
              {t(`reasons.${value}`)}
            </option>
          ))}
        </Select>
        <Button type="button" variant="secondary" size="compact" disabled={pending} onClick={hide}>
          <EyeOff className="size-4" strokeWidth={1.75} aria-hidden />
          {t('hide')}
        </Button>
      </div>
      {error ? (
        <p id={`${selectId}-error`} className="text-caption text-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
