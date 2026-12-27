import { PaymentStatus } from '@up-skills-hub/shared';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { PaymentReceived } from '@/components/jobs/payment-received';
import { NotEmployerPanel, PostJobLayout, TaskNotFound } from '@/components/jobs/post-job-layout';
import { Alert } from '@/components/ui/alert';
import { ButtonLink } from '@/components/ui/button';
import { getEmployerTask } from '@/lib/data/employer-tasks';
import { employerForPosting } from '@/lib/jobs/posting-access';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('PostJob.meta');
  return { title: t('doneTitle'), robots: { index: false, follow: false } };
}

type Props = { params: Promise<{ id: string }> };

/** M7 Payment received: shown once the task's posting fee is paid. */
export default async function PaymentReceivedPage({ params }: Props) {
  const { id } = await params;
  const user = await employerForPosting(`/jobs/new/${id}/done`);
  if (!user) {
    return (
      <PostJobLayout step={null}>
        <NotEmployerPanel />
      </PostJobLayout>
    );
  }
  const task = z.uuid().safeParse(id).success ? await getEmployerTask(id) : null;
  if (!task) {
    return (
      <PostJobLayout step={null}>
        <TaskNotFound />
      </PostJobLayout>
    );
  }
  const payment = task.payment;
  const paid =
    payment && (payment.status === PaymentStatus.PAID || payment.status === PaymentStatus.REFUNDED);
  if (!paid) {
    const t = await getTranslations('PostJob.done');
    return (
      <PostJobLayout step={1}>
        <Alert tone="info" title={t('notPaid')}>
          <ButtonLink href={`/jobs/new/${task.id}/pay`} size="compact" className="mt-sm">
            {t('payNow')}
          </ButtonLink>
        </Alert>
      </PostJobLayout>
    );
  }
  return (
    <PostJobLayout step={2}>
      <PaymentReceived task={task} payment={payment} />
    </PostJobLayout>
  );
}
