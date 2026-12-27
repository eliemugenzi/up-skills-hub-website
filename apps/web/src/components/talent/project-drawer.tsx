'use client';

import {
  PORTFOLIO_DESCRIPTION_MAX,
  PORTFOLIO_IMAGE_UPLOAD,
  PORTFOLIO_TECHNOLOGIES_MAX,
  PORTFOLIO_TITLE_MAX,
  type PortfolioProject,
  portfolioProjectFormSchema,
  type TraineeSkill,
} from '@up-skills-hub/shared';
import { ImagePlus, Pencil, Plus, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { saveProjectAction } from '@/app/trainee/profile/actions';
import { imageProblem } from '@/components/admin/content/image-field';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ChoiceChip } from '@/components/ui/choice-chip';
import { Dialog } from '@/components/ui/dialog';
import { describedBy, Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

interface Draft {
  title: string;
  description: string;
  link: string;
  technologyIds: string[];
  /** Addresses of images already saved that stay. */
  keepImages: string[];
}

type Errors = Partial<Record<keyof Draft | 'images', string>>;

const draftOf = (project?: PortfolioProject): Draft => ({
  title: project?.title ?? '',
  description: project?.description ?? '',
  link: project?.link ?? '',
  technologyIds: project?.technologies.map((skill) => skill.id) ?? [],
  keepImages: project?.images ?? [],
});

/**
 * T2 "Add project" / "Edit project" drawer: title, description, the
 * technologies (from the trainee's own skills), a link and up to 5 images.
 */
export function ProjectDrawer({
  project,
  skills,
  first = false,
}: {
  project?: PortfolioProject;
  skills: TraineeSkill[];
  /** The empty state's "Add your first project" button. */
  first?: boolean;
}) {
  const t = useTranslations('TraineeProfile.drawer');
  const tList = useTranslations('TraineeProfile.portfolio');
  const tCommon = useTranslations('Common');
  const notify = useToast();
  const id = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(() => draftOf(project));
  const [files, setFiles] = useState<File[]>([]);
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const imageCount = draft.keepImages.length + files.length;

  // Local previews of chosen files, released when they change or the drawer closes.
  const previews = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files]);
  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]);

  // Technologies offered: the trainee's skills, plus any this project still lists.
  const choices = [
    ...skills,
    ...(project?.technologies ?? []).filter(
      (skill) => !skills.some((mine) => mine.id === skill.id),
    ),
  ];

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const openDrawer = () => {
    setDraft(draftOf(project));
    setFiles([]);
    setErrors({});
    setServerError(null);
    setOpen(true);
  };

  const addFiles = (list: FileList | null) => {
    const chosen = Array.from(list ?? []);
    if (!chosen.length) return;
    const bad = chosen
      .map((file) => imageProblem(file, PORTFOLIO_IMAGE_UPLOAD.maxBytes))
      .find(Boolean);
    if (bad) {
      setErrors((current) => ({
        ...current,
        images: t(bad === 'type' ? 'imageType' : 'imageSize'),
      }));
      return;
    }
    if (imageCount + chosen.length > PORTFOLIO_IMAGE_UPLOAD.maxCount) {
      setErrors((current) => ({
        ...current,
        images: t('imageCount', { max: PORTFOLIO_IMAGE_UPLOAD.maxCount }),
      }));
      return;
    }
    setErrors((current) => ({ ...current, images: undefined }));
    setFiles((current) => [...current, ...chosen]);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = portfolioProjectFormSchema.safeParse(draft);
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof Draft;
        next[key] ??= issue.message;
      }
      setErrors(next);
      return;
    }
    setSaving(true);
    setServerError(null);
    const form = new FormData();
    for (const file of files) form.append('images', file);
    const result = await saveProjectAction(project?.id ?? null, draft, form);
    setSaving(false);
    if (result.ok) {
      notify(t(project ? 'saved' : 'added', { title: draft.title.trim() }), 'success');
      setOpen(false);
      return;
    }
    setErrors((result.fieldErrors ?? {}) as Errors);
    setServerError(result.message);
  };

  const textProps = (key: 'title' | 'description' | 'link', options: { helper?: boolean }) => ({
    id: `${id}-${key}`,
    value: draft[key],
    'aria-invalid': errors[key] ? true : undefined,
    'aria-describedby': describedBy(`${id}-${key}`, {
      helper: options.helper,
      error: errors[key],
    }),
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      set(key, event.target.value),
  });

  return (
    <>
      {project ? (
        <button
          type="button"
          aria-label={tList('editFor', { title: project.title })}
          title={tList('editFor', { title: project.title })}
          onClick={openDrawer}
          className="inline-flex size-11 items-center justify-center rounded-md text-on-surface-variant hover:bg-surface-alt hover:text-on-surface focus-ring"
        >
          <Pencil className="size-5" strokeWidth={1.75} aria-hidden />
        </button>
      ) : (
        <Button type="button" onClick={openDrawer}>
          <Plus className="size-5" strokeWidth={1.75} aria-hidden />
          {first ? tList('emptyAction') : tList('add')}
        </Button>
      )}
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={t(project ? 'editTitle' : 'addTitle')}
        closeLabel={t('close')}
        variant="side"
      >
        <form onSubmit={submit} noValidate className="flex flex-col gap-lg">
          {serverError ? <Alert tone="error">{serverError}</Alert> : null}
          <Field id={`${id}-title`} label={t('title')} required error={errors.title}>
            <Input
              autoComplete="off"
              maxLength={PORTFOLIO_TITLE_MAX}
              aria-required
              {...textProps('title', {})}
            />
          </Field>
          <Field
            id={`${id}-description`}
            label={t('description')}
            required
            helper={`${draft.description.length} / ${PORTFOLIO_DESCRIPTION_MAX}`}
            error={errors.description}
          >
            <Textarea
              rows={4}
              maxLength={PORTFOLIO_DESCRIPTION_MAX}
              aria-required
              {...textProps('description', { helper: true })}
            />
          </Field>

          <fieldset className="flex flex-col gap-sm" aria-describedby={`${id}-tech-helper`}>
            <legend className="text-label text-on-surface">{t('technologies')}</legend>
            <p id={`${id}-tech-helper`} className="text-caption text-on-surface-variant">
              {choices.length ? t('technologiesHelper') : t('noSkills')}
            </p>
            <div className="flex flex-wrap gap-sm">
              {choices.map((skill) => {
                const checked = draft.technologyIds.includes(skill.id);
                return (
                  <ChoiceChip
                    key={skill.id}
                    id={`${id}-tech-${skill.id}`}
                    type="checkbox"
                    label={skill.name}
                    checked={checked}
                    disabled={!checked && draft.technologyIds.length >= PORTFOLIO_TECHNOLOGIES_MAX}
                    onChange={() =>
                      set(
                        'technologyIds',
                        checked
                          ? draft.technologyIds.filter((item) => item !== skill.id)
                          : [...draft.technologyIds, skill.id],
                      )
                    }
                  />
                );
              })}
            </div>
            {errors.technologyIds ? (
              <p className="text-caption text-error">{errors.technologyIds}</p>
            ) : null}
          </fieldset>

          <Field
            id={`${id}-link`}
            label={t('link')}
            helper={t('linkHelper')}
            error={errors.link}
            optionalLabel={tCommon('optional')}
          >
            <Input
              type="url"
              inputMode="url"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={300}
              placeholder="https://"
              {...textProps('link', { helper: true })}
            />
          </Field>

          <fieldset className="flex flex-col gap-sm" aria-describedby={`${id}-images-helper`}>
            <div className="flex items-center justify-between gap-sm">
              <legend className="text-label text-on-surface">{t('images')}</legend>
              <span className="text-caption text-on-surface-variant">
                {t('imagesCount', { count: imageCount, max: PORTFOLIO_IMAGE_UPLOAD.maxCount })}
              </span>
            </div>
            <ul className="grid grid-cols-2 gap-sm sm:grid-cols-3">
              {[...draft.keepImages, ...previews].map((src, index) => (
                <li key={src} className="relative overflow-hidden rounded-md border border-outline">
                  {/* eslint-disable-next-line @next/next/no-img-element -- private or local preview files. */}
                  <img
                    src={src}
                    alt={t('imageAlt', { number: index + 1 })}
                    className="aspect-video w-full bg-surface-alt object-cover"
                  />
                  <button
                    type="button"
                    aria-label={t('removeImage', { number: index + 1 })}
                    onClick={() => {
                      if (index < draft.keepImages.length) {
                        set(
                          'keepImages',
                          draft.keepImages.filter((_, item) => item !== index),
                        );
                      } else {
                        const fileIndex = index - draft.keepImages.length;
                        setFiles((current) => current.filter((_, item) => item !== fileIndex));
                      }
                    }}
                    className="absolute top-xs right-xs inline-flex size-11 items-center justify-center rounded-full bg-surface/90 text-on-surface hover:bg-surface focus-ring"
                  >
                    <X className="size-4" strokeWidth={1.75} aria-hidden />
                  </button>
                </li>
              ))}
              {imageCount < PORTFOLIO_IMAGE_UPLOAD.maxCount ? (
                <li>
                  <input
                    ref={fileInput}
                    id={`${id}-images`}
                    type="file"
                    multiple
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    aria-describedby={`${id}-images-helper`}
                    onChange={(event) => {
                      addFiles(event.target.files);
                      event.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => fileInput.current?.click()}
                    className="flex aspect-video w-full flex-col items-center justify-center gap-xs rounded-md border-2 border-dashed border-outline-strong bg-surface-alt text-caption text-on-surface-variant hover:border-primary hover:text-primary focus-ring"
                  >
                    <ImagePlus className="size-6" strokeWidth={1.75} aria-hidden />
                    {t('addImage')}
                  </button>
                </li>
              ) : null}
            </ul>
            <p id={`${id}-images-helper`} className="text-caption text-on-surface-variant">
              {t('imagesHelper', { max: PORTFOLIO_IMAGE_UPLOAD.maxCount })}
            </p>
            {errors.images || errors.keepImages ? (
              <p role="alert" className="text-caption text-error">
                {errors.images ?? errors.keepImages}
              </p>
            ) : null}
          </fieldset>

          <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              {t('cancel')}
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? t('saving') : t('save')}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
