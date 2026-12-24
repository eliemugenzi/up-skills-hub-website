'use client';

import {
  type Published,
  type SiteImageSection,
  type SiteSection,
  formatDate,
} from '@up-skills-hub/shared';
import { useTranslations } from 'next-intl';
import { type ReactNode, useState } from 'react';
import {
  type DefaultValues,
  type FieldErrors,
  type FieldValues,
  FormProvider,
  type Resolver,
  useForm,
} from 'react-hook-form';
import { type ZodType } from 'zod';
import { publishSectionAction, sectionImageAction } from '@/app/admin/content/actions';
import { ImageField, imageProblem } from '@/components/admin/content/image-field';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';

/** Puts a message at a dotted path ("achievements.2.value") in react-hook-form's error tree. */
function setError(tree: Record<string, unknown>, path: PropertyKey[], value: unknown) {
  let node = tree;
  path.forEach((key, index) => {
    const name = String(key);
    if (index === path.length - 1) {
      node[name] ??= value;
      return;
    }
    node[name] ??= {};
    node = node[name] as Record<string, unknown>;
  });
}

/** Checks the form with the shared schema the API uses; errors land on the right field. */
export function schemaResolver<T extends FieldValues>(
  schema: ZodType,
  toInput: (values: T) => unknown,
): Resolver<T> {
  return async (values) => {
    const parsed = schema.safeParse(toInput(values));
    if (parsed.success) return { values, errors: {} };
    const errors: Record<string, unknown> = {};
    for (const issue of parsed.error.issues) {
      setError(errors, issue.path, { type: issue.code, message: issue.message });
    }
    return { values: {}, errors: errors as FieldErrors<T> };
  };
}

export interface SectionImage {
  section: SiteImageSection;
  currentUrl: string | null;
  label: string;
  helper: string;
}

/**
 * AD9 section form: the fields (children, reading the form from context),
 * an optional photo, and the sticky bar with who last published it,
 * Discard (back to what is live) and Publish changes (live at once).
 */
export function SectionEditor<T extends FieldValues>({
  section,
  title,
  description,
  defaults,
  schema,
  toInput,
  published,
  image,
  children,
}: {
  section: SiteSection;
  title: string;
  description?: string;
  defaults: T;
  schema: ZodType;
  toInput: (values: T) => unknown;
  published: Published;
  image?: SectionImage;
  children: ReactNode;
}) {
  const t = useTranslations('AdminSite');
  const tc = useTranslations('AdminContent');
  const notify = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | undefined>();
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<T>({
    resolver: schemaResolver(schema, toInput),
    defaultValues: defaults as DefaultValues<T>,
  });
  const {
    handleSubmit,
    reset,
    formState: { isDirty, isSubmitting },
  } = form;
  const changed = isDirty || file !== null;

  const choose = (next: File | null) => {
    const problem = next ? imageProblem(next) : null;
    setFileError(problem ? tc(problem === 'type' ? 'imageType' : 'imageSize') : undefined);
    setFile(problem ? null : next);
  };

  const discard = () => {
    reset(defaults);
    setFile(null);
    setFileError(undefined);
    setServerError(null);
  };

  const submit = handleSubmit(async (values) => {
    setServerError(null);
    if (image && file) {
      const body = new FormData();
      body.set('image', file);
      const uploaded = await sectionImageAction(image.section, body);
      if (!uploaded.ok) {
        setFileError(uploaded.fieldErrors?.image ?? uploaded.message);
        return;
      }
      setFile(null);
    }
    const result = await publishSectionAction({ section, value: toInput(values) });
    if (!result.ok) {
      setServerError(result.message);
      return;
    }
    // What was just published is the new starting point for Discard.
    reset(values);
    notify(t('publishedToast', { section: title }), 'success');
  });

  return (
    <FormProvider {...form}>
      <form onSubmit={submit} noValidate className="flex flex-col" aria-labelledby="section-title">
        <div className="flex flex-col gap-lg p-lg sm:p-xl">
          <div className="flex flex-col gap-xs">
            <h2 id="section-title" className="text-h3 text-on-surface">
              {title}
            </h2>
            {description ? (
              <p className="text-body-sm text-on-surface-variant">{description}</p>
            ) : null}
          </div>
          {serverError ? <Alert tone="error">{serverError}</Alert> : null}
          {children}
          {image ? (
            <ImageField
              id={`${section.toLowerCase()}-image`}
              label={image.label}
              helper={image.helper}
              currentUrl={image.currentUrl}
              currentLabel={t('currentImage')}
              file={file}
              onFileChange={choose}
              error={fileError}
            />
          ) : null}
        </div>
        <PublishBar
          published={published}
          changed={changed}
          submitting={isSubmitting}
          onDiscard={discard}
        />
      </form>
    </FormProvider>
  );
}

/** The bar under a section: who published it last, Discard and Publish changes. */
export function PublishBar({
  published,
  changed,
  submitting,
  onDiscard,
}: {
  published: Published;
  changed?: boolean;
  submitting?: boolean;
  /** Without it (the team, saved person by person) the bar only shows the last change. */
  onDiscard?: () => void;
}) {
  const t = useTranslations('AdminSite');
  return (
    <div className="flex flex-col gap-md rounded-b-lg lg:sticky lg:bottom-0 border-t border-outline bg-surface p-lg sm:flex-row sm:items-center sm:justify-between sm:px-xl">
      <p className="text-body-sm text-on-surface-variant">
        {published.at
          ? published.by
            ? t('publishedBy', { date: formatDate(published.at), name: published.by })
            : t('publishedOn', { date: formatDate(published.at) })
          : t('notPublished')}
      </p>
      {onDiscard ? (
        <div className="flex flex-col-reverse gap-sm sm:flex-row">
          <Button
            type="button"
            variant="ghost"
            disabled={!changed || submitting}
            onClick={onDiscard}
          >
            {t('discard')}
          </Button>
          <Button type="submit" disabled={!changed || submitting}>
            {submitting ? t('publishing') : t('publish')}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
