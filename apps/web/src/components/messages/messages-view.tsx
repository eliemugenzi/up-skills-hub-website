'use client';

import {
  type Message,
  type SocketMessagePayload,
  type SocketReadPayload,
  type ThreadDetail,
  type ThreadSummary,
} from '@up-skills-hub/shared';
import { ArrowLeft, ShieldCheck, WifiOff } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Fragment, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { MY_JOB_STATUS_TONES } from '@/components/employer/jobs/my-jobs-format';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { Composer } from './composer';
import { MessageItem } from './message-item';
import { dayKey, dayLabel, withMessage } from './messages-format';
import { ThreadList } from './thread-list';
import { refreshSession, useMessageEvents } from './messages-live';

async function markRead(taskId: string) {
  const call = () =>
    fetch(`/api/messages/threads/${taskId}/read`, { method: 'POST', credentials: 'include' });
  const response = await call().catch(() => null);
  if (response?.status === 401 && (await refreshSession())) await call().catch(() => null);
}

/** A thread's preview line after a new message. */
function summaryAfter(thread: ThreadSummary, message: Message, open: boolean): ThreadSummary {
  return {
    ...thread,
    lastMessage: {
      preview: (message.body ?? message.attachment?.name ?? '').slice(0, 120),
      fromMe: message.fromMe,
      event: message.event,
      createdAt: message.createdAt,
    },
    unread: message.fromMe === false && !open ? thread.unread + 1 : open ? 0 : thread.unread,
  };
}

/**
 * E4 / T4 Messages (FR-HIR-02, FR-EMP-05, FR-TRN-07): conversations on the
 * left, the open thread in the middle and the task on the right. New lines
 * and read receipts arrive over the socket; the open thread is marked read
 * while the tab is visible. On phones the list and the open thread are
 * shown one at a time, like E3.
 */
export function MessagesView({
  basePath,
  threads: serverThreads,
  thread,
  openOnPhone,
  summary,
}: {
  basePath: string;
  threads: ThreadSummary[];
  thread: ThreadDetail | null;
  openOnPhone: boolean;
  /** The task summary column, rendered for the open thread. */
  summary: ReactNode;
}) {
  const t = useTranslations('Messages');
  const tJobs = useTranslations('MyJobs');
  const router = useRouter();
  const openId = thread?.taskId ?? null;

  const [threads, setThreads] = useState(serverThreads);
  const [messages, setMessages] = useState<Message[]>(thread?.messages ?? []);
  const [otherReadAt, setOtherReadAt] = useState(thread?.otherReadAt ?? null);
  const [hasEarlier, setHasEarlier] = useState(thread?.hasEarlier ?? false);
  const [loadingEarlier, setLoadingEarlier] = useState(false);
  const [source, setSource] = useState({ threads: serverThreads, thread });

  // New server data (another thread opened, or a refresh): start from it.
  if (source.threads !== serverThreads || source.thread?.taskId !== thread?.taskId) {
    const sameThread = source.thread?.taskId === thread?.taskId;
    setSource({ threads: serverThreads, thread });
    setThreads(serverThreads);
    if (!sameThread) {
      setMessages(thread?.messages ?? []);
      setOtherReadAt(thread?.otherReadAt ?? null);
      setHasEarlier(thread?.hasEarlier ?? false);
    }
  }

  const log = useRef<HTMLOListElement>(null);
  const stickToBottom = useRef(true);
  const hrefFor = useCallback((taskId: string) => `${basePath}?task=${taskId}`, [basePath]);

  /** Marks the open thread read while the tab is visible; the API pushes the new badge count. */
  const readOpenThread = useCallback(() => {
    if (!openId || document.visibilityState !== 'visible') return;
    void markRead(openId).then(() =>
      setThreads((current) =>
        current.map((item) => (item.taskId === openId ? { ...item, unread: 0 } : item)),
      ),
    );
  }, [openId]);

  // Opening a thread with unread messages marks it read.
  const openUnread = threads.find((item) => item.taskId === openId)?.unread ?? 0;
  useEffect(() => {
    if (openUnread > 0) readOpenThread();
  }, [openId, openUnread, readOpenThread]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && openUnread > 0) readOpenThread();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [openUnread, readOpenThread]);

  const addMessage = useCallback(
    (taskId: string, message: Message) => {
      const open = taskId === openId && document.visibilityState === 'visible';
      setThreads((current) => {
        const found = current.find((item) => item.taskId === taskId);
        if (!found) return current;
        const updated = summaryAfter(found, message, open);
        return [updated, ...current.filter((item) => item.taskId !== taskId)];
      });
      if (taskId === openId) {
        stickToBottom.current = stickToBottom.current || message.fromMe === true;
        setMessages((current) => withMessage(current, message));
      }
    },
    [openId],
  );

  const { connected } = useMessageEvents({
    onMessage: ({ taskId, message }: SocketMessagePayload) => {
      // A thread this page doesn't know yet (someone was just hired): reload the list.
      if (!threads.some((item) => item.taskId === taskId)) return router.refresh();
      addMessage(taskId, message);
      if (taskId === openId && message.fromMe === false) readOpenThread();
    },
    onRead: ({ taskId, readAt }: SocketReadPayload) => {
      if (taskId === openId) setOtherReadAt(readAt);
    },
  });

  // Keep the newest message in view unless the reader scrolled up.
  useEffect(() => {
    const element = log.current;
    if (element && stickToBottom.current) element.scrollTop = element.scrollHeight;
  }, [messages, openId]);

  const loadEarlier = async () => {
    const first = messages[0];
    if (!openId || !first) return;
    setLoadingEarlier(true);
    const element = log.current;
    const before = element?.scrollHeight ?? 0;
    const { data } = await api.GET('/api/messages/threads/{taskId}', {
      params: { path: { taskId: openId }, query: { before: first.id } },
    });
    setLoadingEarlier(false);
    if (!data) return;
    stickToBottom.current = false;
    setMessages((current) => [...(data.thread.messages as Message[]), ...current]);
    setHasEarlier(data.thread.hasEarlier);
    requestAnimationFrame(() => {
      if (element) element.scrollTop += element.scrollHeight - before;
    });
  };

  const lastMineId = [...messages].reverse().find((message) => message.fromMe === true)?.id;
  const seenId =
    lastMineId && otherReadAt
      ? messages.find((m) => m.id === lastMineId && m.createdAt <= otherReadAt)?.id
      : undefined;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] border-t border-outline bg-surface lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:grid-rows-[minmax(0,1fr)] xl:grid-cols-[minmax(0,2fr)_minmax(0,4fr)_minmax(0,2fr)]">
      <section
        aria-labelledby="conversations-title"
        className={cn(
          'flex-col border-outline lg:min-h-0 lg:border-r',
          openOnPhone ? 'hidden lg:flex' : 'flex',
        )}
      >
        <div className="flex items-baseline justify-between gap-md border-b border-outline px-lg py-lg">
          <h2 id="conversations-title" className="text-h4 text-on-surface">
            {t('conversations')}
          </h2>
          <span className="text-caption text-on-surface-variant">
            {t('threadCount', { count: threads.length })}
          </span>
        </div>
        <div className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          <ThreadList threads={threads} selectedTaskId={openId} hrefFor={hrefFor} />
        </div>
      </section>

      {thread ? (
        <section
          aria-labelledby="thread-title"
          className={cn('min-h-0 flex-col bg-surface-alt lg:flex', openOnPhone ? 'flex' : 'hidden')}
        >
          <div className="flex items-center gap-md border-b border-outline bg-surface px-lg py-md">
            <Link
              href={basePath}
              scroll={false}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-primary focus-ring lg:hidden"
            >
              <ArrowLeft className="size-5" strokeWidth={1.75} aria-hidden />
              <span className="sr-only">{t('backToList')}</span>
            </Link>
            <Avatar name={thread.other.name} src={thread.other.imageUrl} size="sm" unoptimized />
            <div className="flex min-w-0 flex-1 flex-col">
              <h2 id="thread-title" className="truncate text-label text-on-surface">
                {thread.other.name}
              </h2>
              <p className="truncate text-caption text-on-surface-variant">{thread.taskTitle}</p>
            </div>
            <Badge tone={MY_JOB_STATUS_TONES[thread.taskStatus]}>
              {tJobs(`statuses.${thread.taskStatus}`)}
            </Badge>
          </div>
          <p className="flex items-center gap-sm border-b border-outline bg-primary-container px-lg py-sm text-caption text-on-primary-container">
            <ShieldCheck className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
            {t('protected')}
          </p>
          <details className="group border-b border-outline bg-surface xl:hidden">
            <summary className="flex min-h-11 cursor-pointer items-center px-lg text-label text-primary focus-ring focus-visible:-outline-offset-2">
              {t('summaryToggle')}
            </summary>
            {summary}
          </details>
          {connected ? null : (
            <p
              role="status"
              className="flex items-center gap-sm border-b border-outline bg-surface px-lg py-sm text-caption text-on-surface-variant"
            >
              <WifiOff className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
              {t('live.offline')}
            </p>
          )}
          <ol
            ref={log}
            role="log"
            aria-live="polite"
            aria-label={t('messageLog', { name: thread.other.name })}
            onScroll={(event) => {
              const element = event.currentTarget;
              stickToBottom.current =
                element.scrollHeight - element.scrollTop - element.clientHeight < 80;
            }}
            className="flex flex-col gap-lg px-lg py-xl lg:min-h-0 lg:flex-1 lg:overflow-y-auto"
          >
            {hasEarlier ? (
              <li className="flex justify-center">
                <Button
                  type="button"
                  variant="ghost"
                  size="compact"
                  onClick={loadEarlier}
                  disabled={loadingEarlier}
                >
                  {loadingEarlier ? t('loadingEarlier') : t('loadEarlier')}
                </Button>
              </li>
            ) : null}
            {messages.map((message, index) => {
              const previous = messages[index - 1];
              const newDay = !previous || dayKey(previous.createdAt) !== dayKey(message.createdAt);
              return (
                <Fragment key={message.id}>
                  {newDay ? (
                    <li className="flex justify-center" aria-hidden>
                      <span className="rounded-full border border-outline bg-surface px-md py-xs text-caption text-on-surface-variant">
                        {dayLabel(message.createdAt, {
                          today: t('today'),
                          yesterday: t('yesterday'),
                        })}
                      </span>
                    </li>
                  ) : null}
                  <MessageItem
                    message={message}
                    viewerRole={thread.viewerRole}
                    otherName={thread.other.name}
                    seen={message.id === seenId}
                  />
                </Fragment>
              );
            })}
          </ol>
          {thread.canSend ? (
            <Composer
              taskId={thread.taskId}
              onSent={(message) => addMessage(thread.taskId, message)}
            />
          ) : (
            <p className="border-t border-outline bg-surface px-lg py-md text-body-sm text-on-surface-variant">
              {t('composer.closed')}
            </p>
          )}
        </section>
      ) : null}

      {thread ? (
        <div className="hidden min-h-0 overflow-y-auto border-l border-outline xl:block">
          {summary}
        </div>
      ) : null}
    </div>
  );
}
