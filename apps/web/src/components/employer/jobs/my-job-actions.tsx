'use client';

import { type MyJob, TaskStatus } from '@up-skills-hub/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Menu, type MenuItem } from '@/components/ui/menu';
import { CancelTaskDialog, type CancelTarget } from './cancel-task-dialog';
import { WENT_LIVE } from './my-jobs-format';

/** E2 row actions: view the task, its applicants, pay, edit, complete it (E5), or cancel it. */
export function MyJobActions({ job }: { job: Pick<MyJob, 'id' | 'title' | 'status' | 'cancel'> }) {
  const t = useTranslations('MyJobs.actions');
  const [cancelling, setCancelling] = useState<CancelTarget | null>(null);
  const items: MenuItem[] = [];
  if (job.status === TaskStatus.PENDING_PAYMENT) {
    items.push({ label: t('pay'), href: `/jobs/new/${job.id}/pay` });
    items.push({ label: t('edit'), href: `/jobs/new/${job.id}` });
  }
  items.push({ label: t('view'), href: `/jobs/${job.id}` });
  if (WENT_LIVE.includes(job.status)) {
    items.push({ label: t('applicants'), href: `/employer/jobs/${job.id}/applicants` });
  }
  if (job.status === TaskStatus.IN_PROGRESS || job.status === TaskStatus.COMPLETED) {
    items.push({
      label: job.status === TaskStatus.IN_PROGRESS ? t('complete') : t('completed'),
      href: `/employer/jobs/${job.id}/complete`,
    });
  }
  const cancel = job.cancel;
  if (cancel) {
    items.push({
      label: t('cancel'),
      tone: 'danger',
      onSelect: () => setCancelling({ id: job.id, title: job.title, cancel }),
    });
  }
  if (!items.length) return null;
  return (
    <>
      <Menu label={t('label', { title: job.title })} items={items} />
      <CancelTaskDialog task={cancelling} onClose={() => setCancelling(null)} />
    </>
  );
}
