'use client';

import { type Rating, RatingDirection } from '@up-skills-hub/shared';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { rateEmployerAction } from '@/app/trainee/ratings/actions';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { RatingForm } from './rating-form';

export type RateTarget = {
  taskId: string;
  taskTitle: string;
  employerName: string;
  initial: Rating | null;
};

/**
 * T5 rate dialog (FR-HIR-05), opened from `?rate=<task>` so the T3 "Rate"
 * button and reminder emails can link straight to it.
 */
export function RateEmployerDialog({
  target,
  closeHref,
}: {
  target: RateTarget | null;
  closeHref: string;
}) {
  const t = useTranslations('Ratings');
  const tCommon = useTranslations('Common');
  const toast = useToast();
  const router = useRouter();
  const close = () => router.replace(closeHref, { scroll: false });
  return (
    <Dialog
      open={target !== null}
      onClose={close}
      title={
        target
          ? target.initial
            ? t('dialog.editTitle', { employer: target.employerName })
            : t('dialog.title', { employer: target.employerName })
          : ''
      }
      closeLabel={tCommon('close')}
    >
      {target ? (
        <div className="flex flex-col gap-lg">
          <p className="text-body-sm text-on-surface-variant">
            {t('dialog.task', { title: target.taskTitle })}
          </p>
          <RatingForm
            key={target.taskId}
            direction={RatingDirection.TRAINEE_TO_EMPLOYER}
            rateeName={target.employerName}
            initial={target.initial}
            action={(values, edit) => rateEmployerAction(target.taskId, values, edit)}
            onDone={(edit) => {
              toast(edit ? t('saved') : t('submitted'));
              close();
              router.refresh();
            }}
            extraAction={
              <Button type="button" variant="ghost" onClick={close}>
                {t('cancel')}
              </Button>
            }
          />
        </div>
      ) : null}
    </Dialog>
  );
}
