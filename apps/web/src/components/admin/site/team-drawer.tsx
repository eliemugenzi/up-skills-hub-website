'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  type AdminTeamMember,
  TEAM_NAME_MAX,
  TEAM_ROLE_MAX,
  teamMemberInputSchema,
  type TeamMemberInput,
} from '@up-skills-hub/shared';
import { Pencil, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { saveTeamMemberAction } from '@/app/admin/content/actions';
import { ImageField, imageProblem } from '@/components/admin/content/image-field';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog } from '@/components/ui/dialog';
import { describedBy, Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

/**
 * AD9 "Add member" / "Edit member" drawer: photo (optional; initials are
 * shown without one), name, role, LinkedIn and whether the person is shown
 * on About Us. Saving publishes the change at once.
 */
export function TeamDrawer({ member }: { member?: AdminTeamMember }) {
  const t = useTranslations('AdminSite');
  const tc = useTranslations('AdminContent');
  const notify = useToast();
  const [open, setOpen] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoError, setPhotoError] = useState<string | undefined>();
  const [serverError, setServerError] = useState<string | null>(null);
  const id = member ? `team-${member.id}` : 'team-new';
  const defaults: TeamMemberInput = {
    name: member?.name ?? '',
    role: member?.role ?? '',
    linkedinUrl: member?.linkedinUrl ?? '',
    email: member?.email ?? '',
    visible: member?.visible ?? true,
  };
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<TeamMemberInput>({
    resolver: zodResolver(teamMemberInputSchema),
    defaultValues: defaults,
  });

  const close = () => {
    setOpen(false);
    setServerError(null);
    setPhoto(null);
    setPhotoError(undefined);
    reset(defaults);
  };

  const choose = (file: File | null) => {
    const problem = file ? imageProblem(file) : null;
    setPhotoError(problem ? tc(problem === 'type' ? 'imageType' : 'imageSize') : undefined);
    setPhoto(problem ? null : file);
  };

  const submit = handleSubmit(async (values) => {
    setServerError(null);
    const form = new FormData();
    if (photo) form.set('photo', photo);
    const result = await saveTeamMemberAction(member?.id ?? null, values, form);
    if (result.ok) {
      notify(t(member ? 'team.saved' : 'team.added', { name: values.name.trim() }), 'success');
      setOpen(false);
      setPhoto(null);
      if (!member) reset(defaults);
      return;
    }
    for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
      if (field === 'photo') setPhotoError(message);
      else if (
        field === 'name' ||
        field === 'role' ||
        field === 'linkedinUrl' ||
        field === 'email'
      ) {
        setError(field, { message });
      }
    }
    setServerError(result.message);
  });

  return (
    <>
      {member ? (
        <Button
          type="button"
          variant="secondary"
          size="compact"
          aria-label={t('team.editFor', { name: member.name })}
          onClick={() => setOpen(true)}
        >
          <Pencil className="size-4" strokeWidth={1.75} aria-hidden />
          {tc('edit')}
        </Button>
      ) : (
        <Button type="button" onClick={() => setOpen(true)}>
          <Plus className="size-5" strokeWidth={1.75} aria-hidden />
          {t('team.add')}
        </Button>
      )}
      <Dialog
        open={open}
        onClose={close}
        title={t(member ? 'team.editTitle' : 'team.addTitle')}
        closeLabel={tc('close')}
        variant="side"
      >
        <form onSubmit={submit} noValidate className="flex flex-col gap-lg">
          {serverError ? <Alert tone="error">{serverError}</Alert> : null}
          <ImageField
            id={`${id}-photo`}
            label={t('team.photo')}
            helper={t('team.photoHelper')}
            currentUrl={member?.photoUrl ?? null}
            currentLabel={t('team.currentPhoto')}
            file={photo}
            onFileChange={choose}
            error={photoError}
            fit="contain"
          />
          <Field id={`${id}-name`} label={t('team.name')} error={errors.name?.message} required>
            <Input
              id={`${id}-name`}
              autoComplete="off"
              maxLength={TEAM_NAME_MAX}
              aria-required
              aria-invalid={errors.name ? true : undefined}
              aria-describedby={describedBy(`${id}-name`, { error: errors.name })}
              {...register('name')}
            />
          </Field>
          <Field id={`${id}-role`} label={t('team.role')} error={errors.role?.message} required>
            <Input
              id={`${id}-role`}
              autoComplete="off"
              maxLength={TEAM_ROLE_MAX}
              placeholder={t('team.rolePlaceholder')}
              aria-required
              aria-invalid={errors.role ? true : undefined}
              aria-describedby={describedBy(`${id}-role`, { error: errors.role })}
              {...register('role')}
            />
          </Field>
          <Field
            id={`${id}-linkedin`}
            label={t('team.linkedin')}
            optionalLabel={t('optional')}
            helper={t('team.linkedinHelper')}
            error={errors.linkedinUrl?.message}
          >
            <Input
              id={`${id}-linkedin`}
              inputMode="url"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="in/name"
              aria-invalid={errors.linkedinUrl ? true : undefined}
              aria-describedby={describedBy(`${id}-linkedin`, {
                helper: true,
                error: errors.linkedinUrl,
              })}
              {...register('linkedinUrl')}
            />
          </Field>
          <Field
            id={`${id}-email`}
            label={t('team.email')}
            optionalLabel={t('optional')}
            helper={t('team.emailHelper')}
            error={errors.email?.message}
          >
            <Input
              id={`${id}-email`}
              type="email"
              inputMode="email"
              autoComplete="off"
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={describedBy(`${id}-email`, {
                helper: true,
                error: errors.email,
              })}
              {...register('email')}
            />
          </Field>
          <Checkbox id={`${id}-visible`} label={t('team.visible')} {...register('visible')} />
          <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={close}>
              {tc('cancel')}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? t('team.saving') : t('team.save')}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
