'use client';

import { RatingDirection, type Rating } from '@up-skills-hub/shared';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { rateTraineeAction } from '@/app/employer/jobs/[id]/complete/actions';
import { RatingForm } from '@/components/ratings/rating-form';
import { ButtonLink } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';

/** E5 step 2 (FR-HIR-05): the employer rates the trainee, or leaves it for later. */
export function RateStep({
  taskId,
  traineeName,
  initial,
}: {
  taskId: string;
  traineeName: string;
  initial: Rating | null;
}) {
  const t = useTranslations('Completion.rate');
  const tRatings = useTranslations('Ratings');
  const toast = useToast();
  const router = useRouter();
  return (
    <RatingForm
      direction={RatingDirection.EMPLOYER_TO_TRAINEE}
      rateeName={traineeName}
      initial={initial}
      action={(values, edit) => rateTraineeAction(taskId, values, edit)}
      onDone={(edit) => {
        toast(edit ? tRatings('saved') : tRatings('submitted'));
        router.replace(`/employer/jobs/${taskId}/complete`);
        router.refresh();
      }}
      extraAction={
        <ButtonLink
          href={initial ? `/employer/jobs/${taskId}/complete` : '/employer/jobs'}
          variant="secondary"
        >
          {initial ? tRatings('cancel') : t('later')}
        </ButtonLink>
      }
    />
  );
}
