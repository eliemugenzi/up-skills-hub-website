'use client';

import { type AdminProgram, formatDate, OUTLINE_UPLOAD } from '@up-skills-hub/shared';
import { FileText, Upload } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useRef, useState, useTransition } from 'react';
import { programFileAction, removeOutlineAction } from '@/app/admin/programs/actions';
import { ImageField, imageProblem } from '@/components/admin/content/image-field';
import { Button } from '@/components/ui/button';

const kb = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.ceil(bytes / 1024)} KB`;

/**
 * AD5 Files: the course outline PDF (FR-ADM-03) and the program image. Each
 * uploads as soon as it is chosen, apart from the form's Save, and the API
 * checks the file's content again.
 */
export function ProgramFiles({ program }: { program: AdminProgram }) {
  const t = useTranslations('AdminPrograms.form');
  const tContent = useTranslations('AdminContent');
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null);
  const [imageError, setImageError] = useState<string>();
  const outlineInput = useRef<HTMLInputElement>(null);

  const upload = (kind: 'outline' | 'image', file: File, success: string) => {
    const form = new FormData();
    form.set(kind, file);
    startTransition(async () => {
      const result = await programFileAction(program.id, kind, form);
      setMessage(
        result.ok ? { tone: 'success', text: success } : { tone: 'error', text: result.message },
      );
      if (result.ok) router.refresh();
    });
  };

  const chooseOutline = (file: File | undefined) => {
    if (outlineInput.current) outlineInput.current.value = '';
    if (!file) return;
    if (file.type !== OUTLINE_UPLOAD.mimeType) {
      return setMessage({ tone: 'error', text: t('outlineType') });
    }
    if (file.size > OUTLINE_UPLOAD.maxBytes) {
      return setMessage({ tone: 'error', text: t('outlineSize') });
    }
    upload('outline', file, t('outlineSaved'));
  };

  const chooseImage = (file: File | null) => {
    if (!file) return setImageError(undefined);
    const problem = imageProblem(file);
    if (problem) return setImageError(tContent(problem === 'type' ? 'imageType' : 'imageSize'));
    setImageError(undefined);
    upload('image', file, t('imageSaved'));
  };

  const removeOutline = () =>
    startTransition(async () => {
      const result = await removeOutlineAction(program.id);
      setMessage(
        result.ok
          ? { tone: 'success', text: t('outlineRemoved') }
          : { tone: 'error', text: result.message },
      );
      if (result.ok) router.refresh();
    });

  return (
    <section
      aria-labelledby="program-files"
      aria-busy={pending || undefined}
      className="flex flex-col gap-lg rounded-lg border border-outline bg-surface p-lg sm:p-xl"
    >
      <h2 id="program-files" className="text-h4 text-on-surface">
        {t('files')}
      </h2>
      <div className="flex flex-col gap-sm">
        <span className="text-label text-on-surface">{t('outline')}</span>
        <p id="program-outline-helper" className="text-body-sm text-on-surface-variant">
          {t('outlineHelper')}
        </p>
        {program.outline ? (
          <div className="flex items-center gap-md rounded-md border border-outline p-md">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-md bg-primary-container text-on-primary-container">
              <FileText className="size-5" strokeWidth={1.75} aria-hidden />
            </span>
            <div className="flex min-w-0 flex-1 flex-col">
              <a
                href={program.outline.url}
                className="truncate rounded-sm text-label text-primary hover:text-primary-hover focus-ring"
              >
                {program.outline.name}
              </a>
              <span className="text-body-sm text-on-surface-variant">
                {t('outlineUploaded', {
                  size: kb(program.outline.size),
                  date: formatDate(program.outline.uploadedAt),
                })}
              </span>
            </div>
          </div>
        ) : null}
        <input
          ref={outlineInput}
          id="program-outline"
          type="file"
          accept="application/pdf,.pdf"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(event) => chooseOutline(event.target.files?.[0])}
        />
        <div className="flex flex-wrap gap-sm">
          <Button
            type="button"
            variant="secondary"
            size="compact"
            disabled={pending}
            aria-describedby="program-outline-helper"
            onClick={() => outlineInput.current?.click()}
          >
            <Upload className="size-4" strokeWidth={1.75} aria-hidden />
            {pending ? t('uploading') : t(program.outline ? 'outlineReplace' : 'outlineChoose')}
          </Button>
          {program.outline ? (
            <Button
              type="button"
              variant="ghost"
              size="compact"
              className="text-error hover:bg-error-container"
              disabled={pending}
              onClick={removeOutline}
            >
              {t('outlineRemove')}
            </Button>
          ) : null}
        </div>
      </div>
      <ImageField
        id="program-image"
        label={t('image')}
        helper={tContent('imageHelper')}
        currentUrl={program.imageUrl}
        currentLabel={t('currentImage')}
        file={null}
        onFileChange={chooseImage}
        error={imageError}
        fit="contain"
      />
      <p
        role="status"
        className={
          message?.tone === 'error' ? 'text-body-sm text-error' : 'text-body-sm text-success'
        }
      >
        {message?.text}
      </p>
    </section>
  );
}
