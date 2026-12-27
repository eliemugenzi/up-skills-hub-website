'use client';

import {
  MESSAGES_SOCKET_PATH,
  type SocketMessagePayload,
  type SocketReadPayload,
  type SocketUnreadPayload,
} from '@up-skills-hub/shared';
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { io, type Socket } from 'socket.io-client';

/** Asks the API for a fresh access cookie; true when it worked. */
export async function refreshSession(): Promise<boolean> {
  try {
    const response = await fetch('/api/auth/refresh', { method: 'POST', credentials: 'include' });
    return response.ok;
  } catch {
    return false;
  }
}

type Handlers = {
  onMessage?: (payload: SocketMessagePayload) => void;
  onRead?: (payload: SocketReadPayload) => void;
};

type MessagesLive = {
  /** The signed-in user's unread messages, kept live by the API. */
  unread: number;
  connected: boolean;
  /** Listens to new lines and read receipts; returns the unsubscribe. */
  subscribe: (handlers: Handlers) => () => void;
};

const MessagesLiveContext = createContext<MessagesLive | null>(null);

/**
 * One live connection per dashboard tab for employers, trainees and interns
 * (FR-HIR-02). The API pushes new messages, read receipts and the user's
 * unread count; the sidebar badge, the new-message toasts and the Messages
 * page all listen here. When the access cookie is missing or runs out the
 * API closes the socket; the provider refreshes the cookie and reconnects
 * (at most once per 30 seconds, so a signed-out tab doesn't loop).
 */
export function MessagesLiveProvider({
  initialUnread,
  children,
}: {
  initialUnread: number;
  children: ReactNode;
}) {
  const [unread, setUnread] = useState(initialUnread);
  const [connected, setConnected] = useState(true);
  const listeners = useRef(new Set<Handlers>());
  const [seenInitial, setSeenInitial] = useState(initialUnread);

  // A fresh server count (navigation, refresh) wins over the last pushed one.
  if (seenInitial !== initialUnread) {
    setSeenInitial(initialUnread);
    setUnread(initialUnread);
  }

  useEffect(() => {
    let lastRefresh = 0;
    let closed = false;
    const socket: Socket = io({
      path: MESSAGES_SOCKET_PATH,
      addTrailingSlash: false,
      withCredentials: true,
    });
    // Reads the count back as well as taking the API's pushes, so the badge
    // catches up after a reconnect (an API restart, a laptop waking up).
    const syncUnread = async () => {
      try {
        const response = await fetch('/api/messages/unread', { credentials: 'include' });
        if (!response.ok || closed) return;
        const { unread: count } = (await response.json()) as SocketUnreadPayload;
        setUnread(count);
      } catch {
        // Offline: the next push or reconnect fixes it.
      }
    };
    const reconnectWithFreshCookie = async () => {
      if (closed || Date.now() - lastRefresh < 30_000) return;
      lastRefresh = Date.now();
      if ((await refreshSession()) && !closed) socket.connect();
    };
    socket.on('connect', () => {
      setConnected(true);
      void syncUnread();
    });
    socket.on('disconnect', (reason) => {
      setConnected(false);
      // The server closed it (token expired or refused): refresh, then reconnect.
      if (reason === 'io server disconnect') void reconnectWithFreshCookie();
    });
    socket.on('unauthorized', () => void reconnectWithFreshCookie());
    socket.on('unread', ({ unread: count }: SocketUnreadPayload) => setUnread(count));
    socket.on('message', (payload: SocketMessagePayload) => {
      for (const listener of listeners.current) listener.onMessage?.(payload);
      // The Messages page may read it at once; ask after it had the chance.
      if (payload.message.fromMe === false) setTimeout(() => void syncUnread(), 1500);
    });
    socket.on('read', (payload: SocketReadPayload) => {
      for (const listener of listeners.current) listener.onRead?.(payload);
    });
    return () => {
      closed = true;
      socket.close();
    };
  }, []);

  const value = useMemo<MessagesLive>(
    () => ({
      unread,
      connected,
      subscribe: (handlers) => {
        listeners.current.add(handlers);
        return () => listeners.current.delete(handlers);
      },
    }),
    [unread, connected],
  );
  return <MessagesLiveContext.Provider value={value}>{children}</MessagesLiveContext.Provider>;
}

/** The live connection, or null outside an employer or trainee dashboard. */
export function useMessagesLive(): MessagesLive | null {
  return useContext(MessagesLiveContext);
}

/** Subscribes for the component's lifetime, always calling the latest handlers. */
export function useMessageEvents(handlers: Handlers) {
  const live = useMessagesLive();
  const latest = useRef(handlers);
  useEffect(() => {
    latest.current = handlers;
  });
  const subscribe = live?.subscribe;
  useEffect(
    () =>
      subscribe?.({
        onMessage: (payload) => latest.current.onMessage?.(payload),
        onRead: (payload) => latest.current.onRead?.(payload),
      }),
    [subscribe],
  );
  return { connected: live?.connected ?? true };
}
