'use client';

import { MESSAGE_ATTACHMENT, MESSAGE_BODY_MAX, type Message } from '@up-skills-hub/shared';
import { Paperclip, Send, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type FormEvent, type KeyboardEvent, useId, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { refreshSession } from './messages-live';

const ALLOWED = new Set(MESSAGE_ATTACHMENT.extensions.split(','));

async function post(taskId: string, form: FormData): Promise<Response> {
  const send = () =>
    fetch(`/api/messages/threads/${taskId}`, {
      method: 'POST',
      body: form,
      credentials: 'include',
    });
  const response = await send();
  if (response.status !== 401) return response;
  return (await refreshSession()) ? send() : response;
}

/**
 * The message box (FR-HIR-02): text up to 2,000 characters and one file up
 * to 10 MB. Enter sends; Shift+Enter starts a new line. The API checks the
 * file again from its bytes.
 */
export function Composer({
  taskId,
  onSent,
}: {
  taskId: string;
  onSent: (message: Message) => void;
}) {
  const t = useTranslations('Messages.composer');
  const id = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const pickFile = (picked: File | undefined) => {
    if (fileInput.current) fileInput.current.value = '';
    if (!picked) return;
    const extension = `.${picked.name.split('.').pop()?.toLowerCase() ?? ''}`;
    if (!ALLOWED.has(extension)) return setError(t('badType'));
    if (picked.size > MESSAGE_ATTACHMENT.maxBytes) return setError(t('tooBig'));
    setError(null);
    setFile(picked);
  };

  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    if (pending || (!text.trim() && !file)) return;
    const form = new FormData();
    if (text.trim()) form.append('body', text.trim());
    if (file) form.append('file', file);
    setPending(true);
    setError(null);
    try {
      const response = await post(taskId, form);
      const json = (await response.json().catch(() => null)) as {
        message?: Message | string;
      } | null;
      if (response.ok && json && typeof json.message === 'object') {
        onSent(json.message);
        setText('');
        setFile(null);
      } else if (response.status === 409) {
        setError(t('closed'));
      } else {
        setError(typeof json?.message === 'string' ? json.message : t('failed'));
      }
    } catch {
      setError(t('failed'));
    } finally {
      setPending(false);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void submit();
    }
  };

  return (
    <form
      onSubmit={submit}
      className="sticky bottom-0 flex flex-col gap-xs border-t border-outline bg-surface px-lg py-md"
    >
      {file ? (
        <p className="inline-flex max-w-full items-center gap-xs self-start rounded-full bg-primary-container py-xs pr-xs pl-md text-caption text-on-primary-container">
          <span className="truncate">{file.name}</span>
          <button
            type="button"
            onClick={() => setFile(null)}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-full hover:bg-surface focus-ring"
          >
            <X className="size-4" strokeWidth={1.75} aria-hidden />
            <span className="sr-only">{t('removeFile', { name: file.name })}</span>
          </button>
        </p>
      ) : null}
      <div className="flex items-end gap-sm">
        <input
          ref={fileInput}
          id={`${id}-file`}
          type="file"
          accept={MESSAGE_ATTACHMENT.extensions}
          className="sr-only"
          tabIndex={-1}
          onChange={(event) => pickFile(event.target.files?.[0])}
        />
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          className="inline-flex size-12 shrink-0 items-center justify-center rounded-md border border-outline bg-surface text-on-surface-variant hover:bg-surface-alt focus-ring"
        >
          <Paperclip className="size-5" strokeWidth={1.75} aria-hidden />
          <span className="sr-only">{t('attach')}</span>
        </button>
        <label htmlFor={`${id}-text`} className="sr-only">
          {t('label')}
        </label>
        <textarea
          id={`${id}-text`}
          rows={1}
          value={text}
          maxLength={MESSAGE_BODY_MAX}
          placeholder={t('placeholder')}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
          aria-describedby={`${id}-help${error ? ` ${id}-error` : ''}`}
          className="field-sizing-content max-h-40 min-h-12 min-w-0 flex-1 resize-none rounded-md border border-outline bg-surface px-lg py-md text-body-sm text-on-surface placeholder:text-on-surface-variant focus-ring"
        />
        <Button type="submit" size="compact" className="h-12" disabled={pending}>
          {t('send')}
          <Send className="size-4" strokeWidth={1.75} aria-hidden />
        </Button>
      </div>
      <p id={`${id}-help`} className="text-caption text-on-surface-variant">
        {t('help')}
      </p>
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-caption text-error">
          {error}
        </p>
      ) : null}
    </form>
  );
}
