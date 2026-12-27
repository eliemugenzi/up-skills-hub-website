'use client';

import { type Applicant, ApplicationStatus } from '@up-skills-hub/shared';
import { Check } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { reviewApplicationAction } from '@/app/employer/jobs/[id]/applicants/actions';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { HireDialog, type HireTarget } from './hire-dialog';

/** E3 panel buttons: Hire (opens the dialog) and Decline, or Move back for a declined one. */
export function ApplicantActions({
  applicant,
  taskTitle,
  budgetRwf,
  otherApplicants,
}: {
  applicant: Applicant;
  taskTitle: string;
  budgetRwf: number;
  otherApplicants: number;
}) {
  const t = useTranslations('Applicants.actions');
  const toast = useToast();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [hiring, setHiring] = useState<HireTarget | null>(null);
  const firstName = applicant.trainee.fullName.split(' ')[0] ?? applicant.trainee.fullName;
  const declined = applicant.status === ApplicationStatus.DECLINED;

  const setStatus = (status: 'PENDING' | 'DECLINED') =>
    startTransition(async () => {
      const result = await reviewApplicationAction(applicant.id, { status });
      toast(
        result.ok
          ? t(status === 'DECLINED' ? 'declined' : 'restored', {
              name: applicant.trainee.fullName,
            })
          : result.message,
      );
      router.refresh();
    });

  if (declined) {
    return (
      <Button
        type="button"
        variant="secondary"
        disabled={pending}
        onClick={() => setStatus(ApplicationStatus.PENDING)}
      >
        {t('restore')}
      </Button>
    );
  }
  return (
    <>
      <Button
        type="button"

        disabled={pending}
        onClick={() =>
          setHiring({
            applicationId: applicant.id,
            name: applicant.trainee.fullName,
            photoUrl: applicant.trainee.photoUrl,
            proposedPriceRwf: applicant.proposedPriceRwf,
            deliveryDays: applicant.deliveryDays,
          })
        }
      >
        <Check className="size-4" strokeWidth={1.75} aria-hidden />
        {t('hire', { name: firstName })}
      </Button>
      <Button
        type="button"
        variant="ghost"
        disabled={pending}
        onClick={() => setStatus(ApplicationStatus.DECLINED)}
      >
        {t('decline')}
      </Button>
      <HireDialog
        target={hiring}
        taskTitle={taskTitle}
        budgetRwf={budgetRwf}
        otherApplicants={otherApplicants}
        onClose={() => setHiring(null)}
      />
    </>
  );
}
