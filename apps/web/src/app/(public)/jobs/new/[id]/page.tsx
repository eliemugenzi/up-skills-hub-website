import { PaymentStatus, TaskStatus } from '@up-skills-hub/shared';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { NotEmployerPanel, PostJobLayout, TaskNotFound } from '@/components/jobs/post-job-layout';
import { TaskForm } from '@/components/jobs/task-form';
import { Alert } from '@/components/ui/alert';
import { getEmployerTask, getPostingInfo } from '@/lib/data/employer-tasks';
import { getSkills } from '@/lib/data/talent';
import { employerForPosting } from '@/lib/jobs/posting-access';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('PostJob.meta');
  return { title: t('title'), robots: { index: false, follow: false } };
}

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/**
 * M5 for a saved task that isn't paid yet: the employer edits it, then pays.
 * Once a payment is under way or done, the task can't change here.
 */
export default async function EditTaskPage({ params, searchParams }: Props) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const user = await employerForPosting(`/jobs/new/${id}`);
  if (!user) {
    return (
      <PostJobLayout step={null}>
        <NotEmployerPanel />
      </PostJobLayout>
    );
  }
  const task = z.uuid().safeParse(id).success ? await getEmployerTask(id) : null;
  if (!task || task.status === TaskStatus.CANCELLED) {
    return (
      <PostJobLayout step={null}>
        <TaskNotFound />
      </PostJobLayout>
    );
  }
  if (
    task.status !== TaskStatus.PENDING_PAYMENT ||
    task.payment?.status === PaymentStatus.PENDING
  ) {
    redirect(`/jobs/new/${task.id}/${task.submittedAt ? 'done' : 'pay'}`);
  }
  const [t, info, skills] = await Promise.all([
    getTranslations('PostJob.form'),
    getPostingInfo(),
    getSkills(),
  ]);
  return (
    <PostJobLayout step={0}>
      {query.saved ? <Alert tone="success">{t('draftSaved')}</Alert> : null}
      <TaskForm info={info} skills={skills} task={task} />
    </PostJobLayout>
  );
}
