'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { type AdminPartner, PARTNER_NAME_MAX, partnerInputSchema } from '@up-skills-hub/shared';
import { Pencil, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { type z } from 'zod';
import { savePartnerAction } from '@/app/admin/services/actions';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog } from '@/components/ui/dialog';
import { describedBy, Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { ImageField, imageProblem } from './image-field';

type FormValues = z.input<typeof partnerInputSchema>;

/**
 * AD13 "Add partner" / "Edit partner" drawer: logo (PNG, JPG or WebP; needed
 * to add, optional to edit), name, website and whether it is shown. Opened
 * by "Add partner" in the page head, or by a row's Edit button.
 */
export function PartnerDrawer({ partner }: { partner?: AdminPartner }) {
  const t = useTranslations('AdminContent');
  const notify = useToast();
  const [open, setOpen] = useState(false);
  const [logo, setLogo] = useState<File | null>(null);
  const [logoError, setLogoError] = useState<string | undefined>();
  const [serverError, setServerError] = useState<string | null>(null);
  const id = partner ? `partner-${partner.id}` : 'partner-new';
  const defaults: FormValues = {
    name: partner?.name ?? '',
    websiteUrl: partner?.websiteUrl ?? '',
    visible: partner?.visible ?? true,
  };
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(partnerInputSchema), defaultValues: defaults });

  const close = () => {
    setOpen(false);
    setServerError(null);
    setLogo(null);
    setLogoError(undefined);
    reset(defaults);
  };

  const chooseLogo = (file: File | null) => {
    const problem = file ? imageProblem(file) : null;
    setLogoError(problem ? t(problem === 'type' ? 'imageType' : 'imageSize') : undefined);
    setLogo(problem ? null : file);
  };

  const submit = handleSubmit(async (values) => {
    setServerError(null);
    if (!partner && !logo) {
      setLogoError(t('partnerDrawer.logoRequired'));
      return;
    }
    const form = new FormData();
    if (logo) form.set('logo', logo);
    const result = await savePartnerAction(partner?.id ?? null, values, form);
    if (result.ok) {
      const name = values.name.trim();
      notify(t(partner ? 'partnerDrawer.saved' : 'partnerDrawer.added', { name }), 'success');
      setOpen(false);
      setLogo(null);
      if (!partner) reset(defaults);
      return;
    }
    for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
      if (field === 'logo') setLogoError(message);
      else if (field === 'name' || field === 'websiteUrl') setError(field, { message });
    }
    setServerError(result.message);
  });

  return (
    <>
      {partner ? (
        <Button
          type="button"
          variant="secondary"
          size="compact"
          aria-label={t('editFor', { name: partner.name })}
          onClick={() => setOpen(true)}
        >
          <Pencil className="size-4" strokeWidth={1.75} aria-hidden />
          {t('edit')}
        </Button>
      ) : (
        <Button type="button" onClick={() => setOpen(true)}>
          <Plus className="size-5" strokeWidth={1.75} aria-hidden />
          {t('partners.add')}
        </Button>
      )}
      <Dialog
        open={open}
        onClose={close}
        title={t(partner ? 'partnerDrawer.editTitle' : 'partnerDrawer.addTitle')}
        closeLabel={t('close')}
        variant="side"
      >
        <form onSubmit={submit} noValidate className="flex flex-col gap-lg">
          {serverError ? <Alert tone="error">{serverError}</Alert> : null}
          <ImageField
            id={`${id}-logo`}
            label={t('partnerDrawer.logo')}
            helper={t('partnerDrawer.logoHelper')}
            currentUrl={partner?.logoUrl ?? null}
            currentLabel={t('partnerDrawer.currentLogo')}
            file={logo}
            onFileChange={chooseLogo}
            error={logoError}
            required={!partner}
            fit="contain"
          />
          <Field
            id={`${id}-name`}
            label={t('partnerDrawer.name')}
            error={errors.name?.message}
            required
          >
            <Input
              id={`${id}-name`}
              autoComplete="off"
              maxLength={PARTNER_NAME_MAX}
              placeholder={t('partnerDrawer.namePlaceholder')}
              aria-required
              aria-invalid={errors.name ? true : undefined}
              aria-describedby={describedBy(`${id}-name`, { error: errors.name })}
              {...register('name')}
            />
          </Field>
          <Field
            id={`${id}-website`}
            label={t('partnerDrawer.website')}
            helper={t('partnerDrawer.websiteHelper')}
            error={errors.websiteUrl?.message}
          >
            <Input
              id={`${id}-website`}
              type="url"
              inputMode="url"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder={t('partnerDrawer.websitePlaceholder')}
              aria-invalid={errors.websiteUrl ? true : undefined}
              aria-describedby={describedBy(`${id}-website`, {
                helper: true,
                error: errors.websiteUrl,
              })}
              {...register('websiteUrl')}
            />
          </Field>
          <Checkbox
            id={`${id}-visible`}
            label={t('partnerDrawer.visible')}
            {...register('visible')}
          />
          <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={close}>
              {t('cancel')}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? t('partnerDrawer.saving') : t('partnerDrawer.save')}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
