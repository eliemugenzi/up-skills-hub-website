import { MessageSquare } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Alert } from '@/components/ui/alert';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { getThread, listThreads } from '@/lib/data/messages';
import { MessagesView } from './messages-view';
import { TaskSummary } from './task-summary';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * E4 / T4 Messages, shared by /employer/messages and /trainee/messages:
 * `?task=` opens a thread (the newest one on desktop when there is none).
 * The page fills the screen on desktop so only the message log scrolls.
 */
export async function MessagesPage({
  role,
  searchParams,
}: {
  role: 'EMPLOYER' | 'TRAINEE';
  searchParams: SearchParams;
}) {
  const raw = (await searchParams).task;
  const requested = typeof raw === 'string' && UUID.test(raw) ? raw : null;
  const [t, threads] = await Promise.all([getTranslations('Messages'), listThreads()]);
  const openId = requested ?? threads[0]?.taskId ?? null;
  const thread = openId ? await getThread(openId) : null;
  const basePath = role === 'EMPLOYER' ? '/employer/messages' : '/trainee/messages';

  return (
    <div className="flex flex-col lg:h-screen">
      <div className="px-lg py-xl lg:px-2xl">
        <h1 className="text-h2-mobile text-on-surface lg:text-h2">{t('title')}</h1>
      </div>
      {threads.length === 0 ? (
        <div className="px-lg pb-2xl lg:px-2xl">
          <EmptyState
            icon={<MessageSquare strokeWidth={1.75} aria-hidden />}
            title={t('empty.title')}
            description={t(`empty.${role}`)}
            action={
              <ButtonLink href={role === 'EMPLOYER' ? '/employer/jobs' : '/jobs'}>
                {role === 'EMPLOYER' ? t('empty.employerAction') : t('empty.traineeAction')}
              </ButtonLink>
            }
          />
        </div>
      ) : (
        <>
          {requested && !thread ? (
            <div className="px-lg pb-lg lg:px-2xl">
              <Alert tone="info">{t('notFound')}</Alert>
            </div>
          ) : null}
          <MessagesView
            basePath={basePath}
            threads={threads}
            thread={thread}
            openOnPhone={Boolean(requested && thread)}
            summary={thread ? <TaskSummary thread={thread} /> : null}
          />
        </>
      )}
    </div>
  );
}
