'use client';

import {
  COMPANY_DESCRIPTION_MAX,
  COMPANY_LOGO_UPLOAD,
  type CompanyProfile,
  INDUSTRIES,
  RWANDA_DISTRICTS,
  updateCompanyProfileSchema,
} from '@up-skills-hub/shared';
import { CheckCircle2, Circle, Lock, MapPin, ShieldCheck, Trash2, Upload } from 'lucide-react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { useRef, useState, useTransition } from 'react';
import { removeLogoAction, saveCompanyAction, setLogoAction } from '@/app/employer/company/actions';
import { imageProblem } from '@/components/admin/content/image-field';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { describedBy, Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/cn';

export interface CompanyFields {
  name: string;
  industry: string;
  district: string;
  description: string;
  website: string;
  tin: string;
  contactPerson: string;
  phone: string;
}

/** "+250788412905" or "0788412905" → "788 412 905", the digits after the +250 prefix. */
export function nationalPhone(phone: string | null): string {
  const digits = (phone ?? '').replace(/[\s-]/g, '').replace(/^(\+?250|0)/, '');
  return digits.replace(/^(\d{3})(\d{3})(\d{3})$/, '$1 $2 $3');
}

export const fieldsOf = (profile: CompanyProfile): CompanyFields => ({
  name: profile.name,
  industry: profile.industry ?? '',
  district: profile.district ?? '',
  description: profile.description,
  website: profile.website ?? '',
  tin: profile.tin ?? '',
  contactPerson: profile.contactPerson,
  phone: nationalPhone(profile.phone),
});

export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return (
    words.length > 1 ? `${words[0]![0]}${words[1]![0]}` : (words[0]?.slice(0, 2) ?? '')
  ).toUpperCase();
}

/**
 * E7 Company profile (FR-EMP-07): the public details trainees see beside
 * every task, plus contact details only Up Skills Hub sees, with a live
 * "How trainees see you" preview. The logo saves as soon as it is chosen;
 * the other fields save with the sticky bar.
 */
export function CompanyProfileEditor({ profile }: { profile: CompanyProfile }) {
  const t = useTranslations('CompanyProfile');
  const places = useTranslations('TraineeProfile.about');
  const notify = useToast();
  const [saved, setSaved] = useState(() => fieldsOf(profile));
  const [fields, setFields] = useState(saved);
  const [errors, setErrors] = useState<Partial<Record<keyof CompanyFields, string>>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const dirty = (Object.keys(fields) as (keyof CompanyFields)[]).some(
    (key) => fields[key] !== saved[key],
  );

  const set = (key: keyof CompanyFields, value: string) => {
    setFields((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const save = () => {
    const parsed = updateCompanyProfileSchema.safeParse(fields);
    if (!parsed.success) {
      const next: typeof errors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof CompanyFields;
        next[key] ??= issue.message;
      }
      setErrors(next);
      return;
    }
    setServerError(null);
    startSaving(async () => {
      const result = await saveCompanyAction(fields);
      if (result.ok) {
        const next = fieldsOf(result.data.profile);
        setSaved(next);
        setFields(next);
        notify(t('save.saved'), 'success');
        return;
      }
      setErrors((result.fieldErrors ?? {}) as typeof errors);
      setServerError(result.message);
    });
  };

  const districtOf = (value: string) => RWANDA_DISTRICTS.find((item) => item.value === value);
  const districtLabel = (value: string) => {
    const district = districtOf(value);
    return district
      ? places('districtOption', {
          district: district.name,
          province: places(`provinces.${district.province}`),
        })
      : null;
  };

  const checklist = [
    { key: 'logo', done: Boolean(profile.logoUrl) },
    { key: 'description', done: fields.description.trim().length >= 20 },
    {
      key: 'phone',
      done: updateCompanyProfileSchema.shape.phone.safeParse(fields.phone).success,
    },
  ] as const;
  const doneCount = checklist.filter((item) => item.done).length;

  const text = (
    key: keyof CompanyFields,
    options: {
      label: string;
      placeholder?: string;
      optional?: boolean;
      inputMode?: 'url' | 'numeric' | 'tel';
      type?: string;
      autoComplete?: string;
      prefix?: string;
      helper?: string;
      maxLength?: number;
    },
  ) => {
    const id = `company-${key}`;
    return (
      <Field
        id={id}
        label={options.label}
        optionalLabel={options.optional ? t('optional') : undefined}
        helper={options.helper}
        error={errors[key]}
      >
        <Input
          id={id}
          type={options.type ?? 'text'}
          inputMode={options.inputMode}
          autoComplete={options.autoComplete ?? 'off'}
          placeholder={options.placeholder}
          prefix={options.prefix}
          maxLength={options.maxLength}
          value={fields[key]}
          aria-invalid={errors[key] ? true : undefined}
          aria-describedby={describedBy(id, {
            helper: Boolean(options.helper),
            error: errors[key],
          })}
          onChange={(event) => set(key, event.target.value)}
        />
      </Field>
    );
  };

  const previewName = fields.name.trim() || profile.name;
  const previewIndustry = fields.industry ? t(`industries.${fields.industry}`) : null;
  const previewPlace = districtLabel(fields.district);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-xl lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-start">
      <div className="flex flex-col gap-xl pb-4xl">
        {serverError ? <Alert tone="error">{serverError}</Alert> : null}

        <Card as="article" className="flex flex-col gap-lg" aria-labelledby="details-title">
          <div className="flex flex-wrap items-start justify-between gap-sm border-b border-outline pb-lg">
            <div className="flex flex-col gap-xs">
              <h2 id="details-title" className="text-h4 text-on-surface">
                {t('details.title')}
              </h2>
              <p className="text-body-sm text-on-surface-variant">{t('details.intro')}</p>
            </div>
          </div>

          <LogoPicker name={previewName} logoUrl={profile.logoUrl} />

          <div className="grid grid-cols-[minmax(0,1fr)] gap-lg sm:grid-cols-[minmax(0,1fr)_auto]">
            {text('name', { label: t('details.name'), autoComplete: 'organization' })}
            <div className="flex flex-col gap-xs">
              <p id="company-type-label" className="text-label text-on-surface">
                {t('details.type')}
              </p>
              <p
                aria-labelledby="company-type-label"
                className="flex min-h-12 items-center gap-sm rounded-md border border-outline bg-surface-alt px-md text-body-md text-on-surface"
              >
                <ShieldCheck className="size-5 text-primary" strokeWidth={1.75} aria-hidden />
                {t(`types.${profile.type}`)}
                <span className="ml-auto pl-md text-caption text-on-surface-variant">
                  {t('details.readOnly')}
                </span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)] gap-lg sm:grid-cols-2">
            <Field id="company-industry" label={t('details.industry')} error={errors.industry}>
              <Select
                id="company-industry"
                value={fields.industry}
                aria-invalid={errors.industry ? true : undefined}
                aria-describedby={describedBy('company-industry', { error: errors.industry })}
                onChange={(event) => set('industry', event.target.value)}
              >
                <option value="">{t('details.industryPlaceholder')}</option>
                {INDUSTRIES.map((industry) => (
                  <option key={industry} value={industry}>
                    {t(`industries.${industry}`)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field id="company-district" label={t('details.district')} error={errors.district}>
              <Select
                id="company-district"
                value={fields.district}
                aria-invalid={errors.district ? true : undefined}
                aria-describedby={describedBy('company-district', { error: errors.district })}
                onChange={(event) => set('district', event.target.value)}
              >
                <option value="">{t('details.districtPlaceholder')}</option>
                {RWANDA_DISTRICTS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {districtLabel(item.value)}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <Field
            id="company-description"
            label={t('details.description')}
            helper={t('details.descriptionHelper', {
              count: fields.description.length,
              max: COMPANY_DESCRIPTION_MAX,
            })}
            error={errors.description}
          >
            <Textarea
              id="company-description"
              rows={4}
              maxLength={COMPANY_DESCRIPTION_MAX}
              value={fields.description}
              aria-invalid={errors.description ? true : undefined}
              aria-describedby={describedBy('company-description', {
                helper: true,
                error: errors.description,
              })}
              onChange={(event) => set('description', event.target.value)}
            />
          </Field>

          <div className="grid grid-cols-[minmax(0,1fr)] gap-lg sm:grid-cols-2">
            {text('website', {
              label: t('details.website'),
              placeholder: t('details.websitePlaceholder'),
              optional: true,
              type: 'url',
              inputMode: 'url',
              autoComplete: 'url',
            })}
            {text('tin', {
              label: t('details.tin'),
              placeholder: t('details.tinPlaceholder'),
              optional: true,
              inputMode: 'numeric',
              maxLength: 9,
            })}
          </div>
        </Card>

        <Card as="article" className="flex flex-col gap-lg" aria-labelledby="contact-title">
          <div className="flex flex-col gap-xs border-b border-outline pb-lg">
            <h2 id="contact-title" className="text-h4 text-on-surface">
              {t('contact.title')}
            </h2>
            <p className="text-body-sm text-on-surface-variant">{t('contact.intro')}</p>
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-lg sm:grid-cols-2">
            {text('contactPerson', { label: t('contact.person'), autoComplete: 'name' })}
            {text('phone', {
              label: t('contact.phone'),
              placeholder: t('contact.phonePlaceholder'),
              type: 'tel',
              inputMode: 'tel',
              autoComplete: 'tel-national',
              prefix: '+250',
              helper: t('contact.private'),
            })}
          </div>
          <Field id="company-email" label={t('contact.email')} helper={t('contact.emailHelper')}>
            <Input
              id="company-email"
              type="email"
              value={profile.email}
              readOnly
              aria-describedby={describedBy('company-email', { helper: true })}
              suffix={<Lock className="size-5" strokeWidth={1.75} aria-hidden />}
              className="bg-surface-alt text-on-surface-variant"
            />
          </Field>
        </Card>
      </div>

      <aside className="flex flex-col gap-xl lg:sticky lg:top-xl" aria-label={t('preview.label')}>
        <Card className="flex flex-col gap-lg">
          <div className="flex items-center justify-between gap-sm">
            <h2 className="text-overline uppercase text-on-surface-variant">
              {t('preview.title')}
            </h2>
            <Badge tone="success">{t('preview.approved')}</Badge>
          </div>
          <div className="flex flex-col gap-md rounded-lg border border-outline bg-surface-alt p-lg">
            <div className="flex items-center gap-md">
              <CompanyLogo name={previewName} logoUrl={profile.logoUrl} size="md" />
              <div className="flex min-w-0 flex-col">
                <p className="truncate text-h4 text-on-surface" data-testid="preview-name">
                  {previewName}
                </p>
                {previewIndustry ? (
                  <p className="truncate text-caption text-on-surface-variant">{previewIndustry}</p>
                ) : null}
              </div>
            </div>
            {fields.description.trim() ? (
              <p className="line-clamp-4 text-body-sm text-on-surface-variant">
                {fields.description.trim()}
              </p>
            ) : null}
            {previewPlace ? (
              <p className="flex items-center gap-xs border-t border-outline pt-md text-caption text-on-surface-variant">
                <MapPin className="size-4" strokeWidth={1.75} aria-hidden />
                {previewPlace}
              </p>
            ) : null}
          </div>
        </Card>

        <Card className="flex flex-col gap-md">
          <div className="flex items-center justify-between gap-sm">
            <h2 className="text-label-lg text-on-surface">{t('checklist.title')}</h2>
            <p className="text-caption text-on-surface-variant">
              {t('checklist.progress', { done: doneCount, total: checklist.length })}
            </p>
          </div>
          <ul className="flex flex-col gap-sm">
            {checklist.map((item) => (
              <li
                key={item.key}
                className={cn(
                  'flex items-center gap-sm rounded-md border px-md py-sm text-body-sm',
                  item.done
                    ? 'border-success/30 bg-success-container text-on-surface'
                    : 'border-outline text-on-surface',
                )}
              >
                {item.done ? (
                  <CheckCircle2 className="size-5 text-success" strokeWidth={1.75} aria-hidden />
                ) : (
                  <Circle
                    className="size-5 text-on-surface-variant"
                    strokeWidth={1.75}
                    aria-hidden
                  />
                )}
                {t(`checklist.${item.key}`)}
                <span className="ml-auto text-caption text-on-surface-variant">
                  {item.done ? t('checklist.done') : t('checklist.todo')}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </aside>

      {dirty ? (
        <div
          role="region"
          aria-label={t('save.unsaved')}
          className="sticky bottom-lg z-10 flex items-center justify-between gap-md rounded-lg border border-outline bg-surface p-md shadow-card-hover lg:col-start-1"
        >
          <p className="flex items-center gap-sm text-body-sm text-on-surface">
            <span className="size-2 rounded-full bg-warning" aria-hidden />
            {t('save.unsaved')}
          </p>
          <Button type="button" onClick={save} disabled={saving}>
            {saving ? t('save.saving') : t('save.save')}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/** The company logo, or its initials on green, as a rounded square. */
export function CompanyLogo({
  name,
  logoUrl,
  size,
}: {
  name: string;
  logoUrl: string | null;
  size: 'md' | 'lg';
}) {
  const box = size === 'lg' ? 'size-24 text-h3' : 'size-14 text-label-lg';
  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-secondary font-bold text-on-secondary',
        box,
      )}
    >
      {logoUrl ? (
        <Image
          src={logoUrl}
          alt={name}
          width={size === 'lg' ? 96 : 56}
          height={size === 'lg' ? 96 : 56}
          unoptimized
          className="size-full bg-surface object-contain"
        />
      ) : (
        <>
          <span aria-hidden>{initials(name)}</span>
          <span className="sr-only">{name}</span>
        </>
      )}
    </span>
  );
}

/** The logo saves as soon as it is chosen; the API checks its bytes again. */
function LogoPicker({ name, logoUrl }: { name: string; logoUrl: string | null }) {
  const t = useTranslations('CompanyProfile.logo');
  const notify = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, startBusy] = useTransition();

  const choose = (file: File | undefined) => {
    if (!file) return;
    const problem = imageProblem(file, COMPANY_LOGO_UPLOAD.maxBytes);
    if (problem) {
      setError(t(problem));
      return;
    }
    setError(null);
    startBusy(async () => {
      const form = new FormData();
      form.set('logo', file);
      const result = await setLogoAction(form);
      if (result.ok) notify(t('saved'), 'success');
      else setError(result.fieldErrors?.logo ?? result.message);
    });
  };

  const remove = () =>
    startBusy(async () => {
      const result = await removeLogoAction();
      if (result.ok) notify(t('removed'), 'success');
      else setError(result.message);
    });

  return (
    <div className="flex flex-col gap-lg sm:flex-row sm:items-center">
      <CompanyLogo name={name} logoUrl={logoUrl} size="lg" />
      <div className="flex flex-col gap-sm">
        <p className="text-label text-on-surface">{t('title')}</p>
        <p id="company-logo-helper" className="text-caption text-on-surface-variant">
          {t('helper')}
        </p>
        <div className="flex flex-wrap gap-sm">
          <input
            ref={input}
            id="company-logo"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            aria-label={t('title')}
            aria-describedby="company-logo-helper"
            onChange={(event) => {
              choose(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={() => input.current?.click()}
          >
            <Upload className="size-5" strokeWidth={1.75} aria-hidden />
            {busy ? t('uploading') : logoUrl ? t('change') : t('add')}
          </Button>
          {logoUrl ? (
            <Button type="button" variant="ghost" disabled={busy} onClick={remove}>
              <Trash2 className="size-5" strokeWidth={1.75} aria-hidden />
              {t('remove')}
            </Button>
          ) : null}
        </div>
        {error ? (
          <p role="alert" className="text-caption text-error">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
