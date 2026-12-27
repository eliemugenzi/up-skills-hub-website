import { PaymentStatus, postingFee, TaskStatus } from '@up-skills-hub/shared';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { OrderSummary, SimulatedNotice } from '@/components/jobs/order-summary';
import { PaymentForm } from '@/components/jobs/payment-form';
import { NotEmployerPanel, PostJobLayout, TaskNotFound } from '@/components/jobs/post-job-layout';
import { Alert } from '@/components/ui/alert';
import { getEmployerTask, getPostingInfo } from '@/lib/data/employer-tasks';
import { employerForPosting } from '@/lib/jobs/posting-access';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('PostJob.meta');
  return { title: t('payTitle'), robots: { index: false, follow: false } };
}

type Props = { params: Promise<{ id: string }> };

/**
 * M6 Pay posting fee (FR-PST-03). The fee shown is worked out from the
 * current settings, as the API charges it. A paid task goes on to M7.
 */
export default async function PayFeePage({ params }: Props) {
  const { id } = await params;
  const user = await employerForPosting(`/jobs/new/${id}/pay`);
  if (!user) {
    return (
      <PostJobLayout step={null}>
        <NotEmployerPanel />
      </PostJobLayout>
    );
  }
  const task = z.uuid().safeParse(id).success ? await getEmployerTask(id) : null;
  if (!task || (task.status === TaskStatus.CANCELLED && !task.submittedAt)) {
    return (
      <PostJobLayout step={null}>
        <TaskNotFound />
      </PostJobLayout>
    );
  }
  if (task.submittedAt) redirect(`/jobs/new/${task.id}/done`);
  const [t, info] = await Promise.all([getTranslations('PostJob'), getPostingInfo()]);
  if (task.status !== TaskStatus.PENDING_PAYMENT) {
    return (
      <PostJobLayout step={1}>
        <Alert tone="info">{t('pay.notPayable', { status: t(`statuses.${task.status}`) })}</Alert>
      </PostJobLayout>
    );
  }
  const feeRwf = postingFee(task.budgetRwf, info.fees);
  const latest = task.payment;
  return (
    <PostJobLayout step={1}>
      <SimulatedNotice />
      <div className="grid gap-xl lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-start">
        <PaymentForm
          taskId={task.id}
          feeRwf={feeRwf}
          lastFailure={latest?.status === PaymentStatus.FAILED ? latest.failure : null}
          pendingPayment={latest?.status === PaymentStatus.PENDING ? latest : null}
        />
        <OrderSummary
          title={task.title}
          budgetRwf={task.budgetRwf}
          feePercent={info.fees.feePercent}
          feeRwf={feeRwf}
        />
      </div>
    </PostJobLayout>
  );
}
