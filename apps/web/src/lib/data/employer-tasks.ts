import 'server-only';
import {
  type EmployerTask,
  type Payment,
  type PostingInfo,
  type Receipt,
} from '@up-skills-hub/shared';
import { serverApi } from '@/lib/api/server';

/*
 * M5–M7 (FR-PST-01–03, FR-EMP-04), read from the API with the signed-in
 * employer's cookies. The API checks the role and that the task is theirs;
 * anything not theirs answers 404, shown here as null.
 */

const missing = (status: number) => status === 404 || status === 400;

/** The posting fee rules and who the task is posted as. */
export async function getPostingInfo(): Promise<PostingInfo> {
  const { data, error } = await (await serverApi()).GET('/api/employer/posting');
  if (!data) throw new Error(`Could not load the posting rules: ${JSON.stringify(error)}`);
  return data;
}

export async function getEmployerTask(id: string): Promise<EmployerTask | null> {
  const { data, error, response } = await (
    await serverApi()
  ).GET('/api/employer/tasks/{id}', { params: { path: { id } } });
  if (missing(response.status)) return null;
  if (!data) throw new Error(`Could not load the task: ${JSON.stringify(error)}`);
  return data.task;
}

export async function getEmployerPayment(id: string): Promise<Payment | null> {
  const { data, error, response } = await (
    await serverApi()
  ).GET('/api/employer/payments/{id}', { params: { path: { id } } });
  if (missing(response.status)) return null;
  if (!data) throw new Error(`Could not load the payment: ${JSON.stringify(error)}`);
  return data.payment;
}

/** The simulated card checkout's payment and task. */
export async function getCheckout(
  ref: string,
): Promise<{ payment: Payment; task: { id: string; title: string } } | null> {
  const { data, error, response } = await (
    await serverApi()
  ).GET('/api/employer/checkout/{ref}', { params: { path: { ref } } });
  if (missing(response.status)) return null;
  if (!data) throw new Error(`Could not load the checkout: ${JSON.stringify(error)}`);
  return data;
}

export async function getReceipt(paymentId: string): Promise<Receipt | null> {
  const { data, error, response } = await (
    await serverApi()
  ).GET('/api/employer/payments/{id}/receipt', { params: { path: { id: paymentId } } });
  if (missing(response.status)) return null;
  if (!data) throw new Error(`Could not load the receipt: ${JSON.stringify(error)}`);
  return data.receipt;
}
