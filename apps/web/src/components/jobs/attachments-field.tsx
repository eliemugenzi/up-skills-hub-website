'use client';

import { TASK_ATTACHMENTS, type TaskAttachment } from '@up-skills-hub/shared';
import { FileText, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { FileUpload, formatFileSize } from '@/components/ui/file-upload';

const ACCEPT = '.pdf,.png,.jpg,.jpeg,.docx,' + TASK_ATTACHMENTS.mimeTypes.join(',');
const EXTENSIONS = /\.(pdf|png|jpe?g|docx)$/i;

/**
 * Why a chosen file can't be attached, or null. The API checks the bytes
 * again; this only spares the employer a round trip.
 */
export function attachmentProblem(file: File): 'type' | 'size' | null {
  const knownType = (TASK_ATTACHMENTS.mimeTypes as readonly string[]).includes(file.type);
  if (!EXTENSIONS.test(file.name) || (file.type && !knownType)) return 'type';
  if (file.size > TASK_ATTACHMENTS.maxBytes) return 'size';
  return null;
}

/**
 * M5 "Attachments (optional)": up to 3 PDF, PNG, JPG or DOCX files of 10 MB.
 * On edit, files already on the task are listed too and can be removed.
 */
export function AttachmentsField({
  id,
  kept,
  files,
  onKeptChange,
  onFilesChange,
  error,
  onError,
}: {
  id: string;
  kept: TaskAttachment[];
  files: File[];
  onKeptChange: (kept: TaskAttachment[]) => void;
  onFilesChange: (files: File[]) => void;
  error?: string;
  onError: (message: string | undefined) => void;
}) {
  const t = useTranslations('PostJob.form');
  const size = formatFileSize(TASK_ATTACHMENTS.maxBytes);
  const count = kept.length + files.length;
  const full = count >= TASK_ATTACHMENTS.maxCount;

  const add = (file: File | null) => {
    if (!file) return;
    const problem = attachmentProblem(file);
    if (problem) return onError(problem === 'type' ? t('fileType') : t('fileSize', { size }));
    if (full) return onError(t('fileCount', { max: TASK_ATTACHMENTS.maxCount }));
    onError(undefined);
    onFilesChange([...files, file]);
  };

  const row = (key: string, name: string, bytes: number, remove: () => void) => (
    <li
      key={key}
      className="flex items-center justify-between gap-md rounded-md border border-outline bg-surface-alt py-xs pr-xs pl-lg"
    >
      <span className="flex min-w-0 items-center gap-md">
        <FileText className="size-5 shrink-0 text-primary" strokeWidth={1.75} aria-hidden />
        <span className="min-w-0 truncate text-label text-on-surface">{name}</span>
        <span className="shrink-0 text-caption text-on-surface-variant tabular-nums">
          {formatFileSize(bytes)}
        </span>
      </span>
      <button
        type="button"
        onClick={remove}
        aria-label={t('removeFile', { name })}
        className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-on-surface-variant hover:bg-error-container hover:text-error focus-ring"
      >
        <Trash2 className="size-4" strokeWidth={1.75} aria-hidden />
      </button>
    </li>
  );

  return (
    <div className="flex flex-col gap-sm">
      <p className="self-end text-caption text-on-surface-variant">
        {t('attachmentsLimit', { max: TASK_ATTACHMENTS.maxCount, size })}
      </p>
      {full ? (
        <p className="text-label text-on-surface">
          {t('attachments')}{' '}
          <span className="font-normal text-on-surface-variant">{t('optional')}</span>
        </p>
      ) : (
        <FileUpload
          id={id}
          label={t('attachments')}
          optionalLabel={t('optional')}
          helper={t('attachmentsHelper', { size })}
          accept={ACCEPT}
          file={null}
          onFileChange={add}
          error={error}
          texts={{
            drop: t('drop'),
            browse: t('browse'),
            choose: t('choose'),
            remove: (name) => t('removeFile', { name }),
          }}
        />
      )}
      {count ? (
        <ul className="flex flex-col gap-sm">
          {kept.map((file) =>
            row(file.url, file.name, file.size, () =>
              onKeptChange(kept.filter((item) => item.url !== file.url)),
            ),
          )}
          {files.map((file, index) =>
            row(`${file.name}-${index}`, file.name, file.size, () =>
              onFilesChange(files.filter((_, i) => i !== index)),
            ),
          )}
        </ul>
      ) : null}
      {full && error ? <p className="text-caption text-error">{error}</p> : null}
    </div>
  );
}
