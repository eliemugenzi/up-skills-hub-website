'use client';

import { CircleAlert, CloudUpload, FileText, Paperclip, Trash2 } from 'lucide-react';
import { type DragEvent, type ReactNode, useId, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { buttonVariants } from './button';

/** "420 KB", "1.2 MB". */
export function formatFileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * File input (DESIGN.md §6 Forms). `dropzone` is a dashed drag-and-drop area
 * for the main document; `compact` is one row with a "Choose file" button for
 * optional extras. The native input stays in the page (visually hidden), so
 * it keeps keyboard access and its focus ring shows on the visible control.
 * Checking type and size is the parent's job: it gets each chosen file
 * through `onFileChange` and passes back `error`.
 */
export function FileUpload({
  id,
  label,
  required = false,
  optionalLabel,
  helper,
  error,
  accept,
  file,
  onFileChange,
  variant = 'dropzone',
  texts,
  className,
}: {
  id: string;
  label: ReactNode;
  required?: boolean;
  optionalLabel?: string;
  /** Allowed types and size, e.g. "PDF, max 5 MB". */
  helper: ReactNode;
  error?: string;
  accept?: string;
  file: File | null;
  onFileChange: (file: File | null) => void;
  variant?: 'dropzone' | 'compact';
  texts: {
    /** Dropzone: "Drag and drop your CV here, or". */
    drop: string;
    /** Dropzone: "browse file". */
    browse: string;
    /** Compact: "Choose file". */
    choose: string;
    /** Accessible name of the remove button, e.g. "Remove CV.pdf". */
    remove: (fileName: string) => string;
  };
  className?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const labelId = useId();
  const helperId = `${id}-helper`;
  const errorId = `${id}-error`;

  function pick(next: File | null) {
    onFileChange(next);
    // Clear the native value so choosing the same file again still fires onChange.
    if (inputRef.current) inputRef.current.value = '';
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    const dropped = event.dataTransfer.files?.[0];
    if (dropped) pick(dropped);
  }

  const input = (
    <input
      ref={inputRef}
      id={id}
      type="file"
      accept={accept}
      className="sr-only"
      aria-labelledby={labelId}
      aria-describedby={[helperId, error ? errorId : null].filter(Boolean).join(' ')}
      aria-invalid={error ? true : undefined}
      aria-required={required || undefined}
      onChange={(event) => pick(event.target.files?.[0] ?? null)}
    />
  );

  return (
    <div className={cn('flex flex-col gap-sm', className)}>
      <span id={labelId} className="text-label text-on-surface">
        {label}
        {required ? (
          <span className="text-error" aria-hidden>
            {' '}
            *
          </span>
        ) : optionalLabel ? (
          <span className="font-normal text-on-surface-variant"> {optionalLabel}</span>
        ) : null}
      </span>

      {variant === 'dropzone' ? (
        <label
          htmlFor={id}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            'flex cursor-pointer flex-col items-center gap-sm rounded-lg border-2 border-dashed bg-surface-alt p-xl text-center transition-colors duration-120 ease-out hover:border-primary has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary',
            dragging ? 'border-primary bg-primary-container' : 'border-outline-strong',
            error && 'border-error',
          )}
        >
          <span className="inline-flex size-12 items-center justify-center rounded-full bg-primary-container text-primary">
            <CloudUpload className="size-6" strokeWidth={1.75} aria-hidden />
          </span>
          <span className="text-label text-on-surface">
            {texts.drop} <span className="text-primary underline">{texts.browse}</span>
          </span>
          <span id={helperId} className="text-caption text-on-surface-variant">
            {helper}
          </span>
          {input}
        </label>
      ) : (
        <div
          className={cn(
            'flex flex-col gap-md rounded-md border bg-surface px-lg py-md sm:flex-row sm:items-center sm:justify-between',
            error ? 'border-error' : 'border-outline',
          )}
        >
          <span id={helperId} className="text-body-sm text-on-surface-variant">
            {helper}
          </span>
          <label
            htmlFor={id}
            className={cn(
              buttonVariants({ variant: 'secondary', size: 'compact', surface: null }),
              'cursor-pointer self-start has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary sm:self-auto',
            )}
          >
            <Paperclip className="size-4" strokeWidth={1.75} aria-hidden />
            {texts.choose}
            {input}
          </label>
        </div>
      )}

      {file ? (
        <div className="flex items-center justify-between gap-md rounded-md border border-outline bg-surface py-xs pr-xs pl-lg">
          <span className="flex min-w-0 items-center gap-md">
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-md bg-primary-container text-primary">
              <FileText className="size-5" strokeWidth={1.75} aria-hidden />
            </span>
            <span className="min-w-0 truncate text-label text-on-surface tabular-nums">
              {file.name} · {formatFileSize(file.size)}
            </span>
          </span>
          <button
            type="button"
            onClick={() => pick(null)}
            aria-label={texts.remove(file.name)}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-on-surface-variant transition-colors duration-120 ease-out hover:bg-error-container hover:text-error focus-ring"
          >
            <Trash2 className="size-4" strokeWidth={1.75} aria-hidden />
          </button>
        </div>
      ) : null}

      {error ? (
        <p id={errorId} className="flex items-start gap-xs text-caption text-error">
          <CircleAlert className="mt-px size-4 shrink-0" strokeWidth={1.75} aria-hidden />
          {error}
        </p>
      ) : null}
    </div>
  );
}
