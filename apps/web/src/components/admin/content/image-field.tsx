'use client';

import { CONTENT_IMAGE_UPLOAD } from '@up-skills-hub/shared';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo } from 'react';
import { FileUpload } from '@/components/ui/file-upload';
import { cn } from '@/lib/cn';

/** A chosen image's problem, checked before upload (the API checks the bytes again). */
export function imageProblem(
  file: File,
  maxBytes: number = CONTENT_IMAGE_UPLOAD.maxBytes,
): 'type' | 'size' | null {
  if (!(CONTENT_IMAGE_UPLOAD.mimeTypes as readonly string[]).includes(file.type)) return 'type';
  if (file.size > maxBytes) return 'size';
  return null;
}

/**
 * AD13 image picker: the current image (or the one just chosen) as a preview,
 * and a compact "Choose image" upload. `fit="contain"` for logos.
 */
export function ImageField({
  id,
  label,
  helper,
  currentUrl,
  currentLabel,
  file,
  onFileChange,
  error,
  required,
  fit = 'cover',
}: {
  id: string;
  label: string;
  helper: string;
  currentUrl: string | null;
  currentLabel: string;
  file: File | null;
  onFileChange: (file: File | null) => void;
  error?: string;
  required?: boolean;
  fit?: 'cover' | 'contain';
}) {
  const t = useTranslations('AdminContent');
  // A local preview of the chosen file, released when it changes or the drawer closes.
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => (preview ? URL.revokeObjectURL(preview) : undefined), [preview]);

  const shown = preview ?? currentUrl;
  const box = cn(
    'flex w-full items-center justify-center overflow-hidden rounded-md border border-outline',
    fit === 'contain' ? 'h-32 bg-surface p-md' : 'aspect-video bg-surface-alt',
  );
  return (
    <div className="flex flex-col gap-sm">
      <FileUpload
        id={id}
        label={label}
        required={required}
        helper={helper}
        error={error}
        accept={CONTENT_IMAGE_UPLOAD.mimeTypes.join(',')}
        file={file}
        onFileChange={onFileChange}
        variant="compact"
        texts={{
          drop: '',
          browse: '',
          choose: t('imageChoose'),
          remove: (name) => t('imageRemove', { name }),
        }}
      />
      {shown ? (
        <div className={box}>
          {/* A local preview (blob:) or a stored image; next/image cannot show blob URLs. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={shown}
            alt={preview ? '' : currentLabel}
            className={cn('size-full', fit === 'contain' ? 'object-contain' : 'object-cover')}
          />
        </div>
      ) : fit === 'cover' ? (
        <div className={box}>
          <span className="text-body-sm text-on-surface-variant">{t('noImage')}</span>
        </div>
      ) : null}
    </div>
  );
}
