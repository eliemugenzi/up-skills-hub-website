'use client';

import { type AdminProject, projectInputSchema } from '@up-skills-hub/shared';
import { Pencil, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { saveProjectAction } from '@/app/admin/stories/actions';
import { ImageField, imageProblem } from '@/components/admin/content/image-field';
import { schemaResolver } from '@/components/admin/site/section-editor';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog } from '@/components/ui/dialog';
import { describedBy, Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

/** Technologies and trainee names are typed as comma-separated lists. */
interface ProjectForm {
  title: string;
  description: string;
  technologies: string;
  trainees: string;
  liveUrl: string;
  visible: boolean;
}

const split = (value: string) => value.split(',').map((item) => item.trim());
const toInput = (values: ProjectForm) => ({
  ...values,
  technologies: split(values.technologies),
  trainees: split(values.trainees),
});

/** AD12 "Add project" / "Edit project" drawer; saving publishes at once. */
export function ProjectDrawer({ project }: { project?: AdminProject }) {
  const t = useTranslations('AdminStories');
  const tc = useTranslations('AdminContent');
  const tCommon = useTranslations('Common');
  const notify = useToast();
  const [open, setOpen] = useState(false);
  const [image, setImage] = useState<File | null>(null);
  const [imageError, setImageError] = useState<string | undefined>();
  const [serverError, setServerError] = useState<string | null>(null);
  const id = project ? `project-${project.id}` : 'project-new';
  const defaults: ProjectForm = {
    title: project?.title ?? '',
    description: project?.description ?? '',
    technologies: project?.technologies.join(', ') ?? '',
    trainees: project?.trainees.map((trainee) => trainee.name).join(', ') ?? '',
    liveUrl: project?.liveUrl ?? '',
    visible: project?.visible ?? true,
  };
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ProjectForm>({
    resolver: schemaResolver<ProjectForm>(projectInputSchema, toInput),
    defaultValues: defaults,
  });

  const close = () => {
    setOpen(false);
    setServerError(null);
    setImage(null);
    setImageError(undefined);
    reset(defaults);
  };

  const choose = (file: File | null) => {
    const problem = file ? imageProblem(file) : null;
    setImageError(problem ? tc(problem === 'type' ? 'imageType' : 'imageSize') : undefined);
    setImage(problem ? null : file);
  };

  const submit = handleSubmit(async (values) => {
    setServerError(null);
    const form = new FormData();
    if (image) form.set('image', image);
    const result = await saveProjectAction(project?.id ?? null, toInput(values), form);
    if (result.ok) {
      notify(
        t(project ? 'projectDrawer.saved' : 'projectDrawer.added', { title: values.title.trim() }),
        'success',
      );
      setOpen(false);
      setImage(null);
      if (!project) reset(defaults);
      return;
    }
    for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
      if (field === 'image') setImageError(message);
      else if (field in defaults && field !== 'visible') {
        setError(field as keyof Omit<ProjectForm, 'visible'>, { message });
      }
    }
    setServerError(result.message);
  });

  const field = (
    name: keyof Omit<ProjectForm, 'visible'>,
    options: { required?: boolean; helper?: boolean; multiline?: boolean; max: number },
  ) => {
    const fieldId = `${id}-${name}`;
    const error = errors[name]?.message;
    const props = {
      id: fieldId,
      maxLength: options.max,
      'aria-required': options.required || undefined,
      'aria-invalid': error ? true : undefined,
      'aria-describedby': describedBy(fieldId, { helper: options.helper, error }),
      ...register(name),
    };
    return (
      <Field
        id={fieldId}
        label={t(`projectDrawer.${name}`)}
        helper={
          options.helper ? t(`projectDrawer.${name}Helper` as 'projectDrawer.title') : undefined
        }
        error={error}
        required={options.required}
        optionalLabel={options.required ? undefined : tCommon('optional')}
      >
        {options.multiline ? (
          <Textarea rows={4} {...props} />
        ) : (
          <Input
            autoComplete="off"
            {...(name === 'liveUrl'
              ? { inputMode: 'url' as const, autoCapitalize: 'none', spellCheck: false }
              : {})}
            {...props}
          />
        )}
      </Field>
    );
  };

  return (
    <>
      {project ? (
        <Button
          type="button"
          variant="secondary"
          size="compact"
          aria-label={t('projectDrawer.editFor', { title: project.title })}
          onClick={() => setOpen(true)}
        >
          <Pencil className="size-4" strokeWidth={1.75} aria-hidden />
          {tc('edit')}
        </Button>
      ) : (
        <Button type="button" onClick={() => setOpen(true)}>
          <Plus className="size-5" strokeWidth={1.75} aria-hidden />
          {t('projectDrawer.add')}
        </Button>
      )}
      <Dialog
        open={open}
        onClose={close}
        title={t(project ? 'projectDrawer.editTitle' : 'projectDrawer.addTitle')}
        closeLabel={tc('close')}
        variant="side"
      >
        <form onSubmit={submit} noValidate className="flex flex-col gap-lg">
          {serverError ? <Alert tone="error">{serverError}</Alert> : null}
          <ImageField
            id={`${id}-image`}
            label={t('projectDrawer.image')}
            helper={t('projectDrawer.imageHelper')}
            currentUrl={project?.imageUrl ?? null}
            currentLabel={t('projectDrawer.currentImage')}
            file={image}
            onFileChange={choose}
            error={imageError}
          />
          {field('title', { required: true, max: 120 })}
          {field('description', { required: true, multiline: true, max: 600 })}
          {field('technologies', { required: true, helper: true, max: 300 })}
          {field('trainees', { required: true, helper: true, max: 800 })}
          {field('liveUrl', { max: 300 })}
          <Checkbox
            id={`${id}-visible`}
            label={t('projectDrawer.visible')}
            {...register('visible')}
          />
          <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={close}>
              {tc('cancel')}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? t('projectDrawer.saving') : t('projectDrawer.save')}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
