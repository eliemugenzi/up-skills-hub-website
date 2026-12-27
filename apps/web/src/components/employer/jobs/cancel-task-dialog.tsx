'use client';

import { type MyJob } from '@up-skills-hub/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { cancelTaskAction } from '@/app/employer/jobs/actions';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';

export type CancelTarget = { id: string; title: string; cancel: NonNullable<MyJob['cancel']> };

/**
 * E2 "Cancel task" (FR-EMP-03): says what happens to the fee before the
 * employer confirms (SRD Q3): nothing to refund before paying, refunded
 * while waiting for approval (simulated), kept once the task is live.
 */
export function CancelTaskDialog({
  task,
  onClose,
}: {
  task: CancelTarget | null;
  onClose: () => void;
}) {
  const t = useTranslations('MyJobs.cancel');
  const toast = useToast();
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = () => {
    setError(null);
    onClose();
  };

  const confirm = async () => {
    if (!task) return;
    setWorking(true);
    setError(null);
    const result = await cancelTaskAction(task.id);
    setWorking(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    close();
    toast(t(result.data.refunded ? 'doneRefunded' : 'done', { title: task.title }));
  };

  return (
    <Dialog
      open={task !== null}
      onClose={close}
      title={task ? t('title', { title: task.title }) : ''}
      closeLabel={t('close')}
      footer={
        <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" onClick={close}>
            {t('keep')}
          </Button>
          <Button type="button" variant="destructive" disabled={working} onClick={confirm}>
            {working ? t('working') : t('confirm')}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-md">
        {task ? <p className="text-body-md text-on-surface">{t(`text.${task.cancel}`)}</p> : null}
        {error ? <Alert tone="error">{error}</Alert> : null}
      </div>
    </Dialog>
  );
}
