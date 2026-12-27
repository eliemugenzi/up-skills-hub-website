import 'server-only';
import { type ThreadDetail, type ThreadSummary } from '@up-skills-hub/shared';
import { serverApi } from '@/lib/api/server';

/** E4 / T4: the signed-in user's threads, newest first. */
export async function listThreads(): Promise<ThreadSummary[]> {
  const { data, error } = await (await serverApi()).GET('/api/messages/threads');
  if (!data) throw new Error(`Could not load conversations: ${JSON.stringify(error)}`);
  return data.threads as ThreadSummary[];
}

/** One thread with its latest messages; null when it isn't the user's. */
export async function getThread(taskId: string): Promise<ThreadDetail | null> {
  const { data, error, response } = await (
    await serverApi()
  ).GET('/api/messages/threads/{taskId}', { params: { path: { taskId }, query: {} } });
  if (response.status === 404 || response.status === 400) return null;
  if (!data) throw new Error(`Could not load the conversation: ${JSON.stringify(error)}`);
  return data.thread as ThreadDetail;
}

/** The sidebar's Messages badge; 0 when it can't be read. */
export async function getUnreadMessages(): Promise<number> {
  try {
    const { data } = await (await serverApi()).GET('/api/messages/unread');
    return data?.unread ?? 0;
  } catch {
    return 0;
  }
}
