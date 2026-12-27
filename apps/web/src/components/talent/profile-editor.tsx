'use client';

import {
  MemberKind,
  type MyProfile,
  PROFILE_BIO_MAX,
  PROFILE_HEADLINE_MAX,
  PROFILE_PHOTO_UPLOAD,
  RWANDA_DISTRICTS,
  updateMyProfileSchema,
} from '@up-skills-hub/shared';
import { Camera, ExternalLink, Lock, Trash2, User } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useRef, useState, useTransition } from 'react';
import {
  removePhotoAction,
  saveProfileAction,
  setPhotoAction,
} from '@/app/trainee/profile/actions';
import { imageProblem } from '@/components/admin/content/image-field';
import { Alert } from '@/components/ui/alert';
import { Avatar } from '@/components/ui/avatar';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { describedBy, Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/components/ui/toast';
import { TalentCard } from './talent-card';

interface ProfileFields {
  headline: string;
  bio: string;
  district: string;
  showPublicly: boolean;
}

const fieldsOf = (profile: MyProfile): ProfileFields => ({
  headline: profile.headline ?? '',
  bio: profile.bio ?? '',
  district: profile.district ?? '',
  showPublicly: profile.showPublicly,
});

const toInput = (fields: ProfileFields) => ({
  ...fields,
  district: fields.district || null,
});

/**
 * T6 My profile (FR-TRN-01, FR-PRF-01): photo, about, program and
 * visibility, with a live "How employers see you" preview. The photo saves
 * as soon as it is chosen; the other fields save with the sticky bar.
 */
export function ProfileEditor({
  profile,
  programLabel,
}: {
  profile: MyProfile;
  programLabel: string | null;
}) {
  const t = useTranslations('TraineeProfile');
  const notify = useToast();
  const [saved, setSaved] = useState(() => fieldsOf(profile));
  const [fields, setFields] = useState(saved);
  const [errors, setErrors] = useState<Partial<Record<keyof ProfileFields, string>>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const dirty = (Object.keys(fields) as (keyof ProfileFields)[]).some(
    (key) => fields[key] !== saved[key],
  );

  const set = <K extends keyof ProfileFields>(key: K, value: ProfileFields[K]) => {
    setFields((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const save = () => {
    const parsed = updateMyProfileSchema.safeParse(toInput(fields));
    if (!parsed.success) {
      const next: typeof errors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof ProfileFields;
        next[key] ??= issue.message;
      }
      setErrors(next);
      return;
    }
    setServerError(null);
    startSaving(async () => {
      const result = await saveProfileAction(toInput(fields));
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

  const district = RWANDA_DISTRICTS.find((item) => item.value === fields.district);
  const location = district
    ? t('about.districtOption', {
        district: district.name,
        province: t(`about.provinces.${district.province}`),
      })
    : null;

  return (
    <div className="grid gap-xl lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-start">
      <div className="flex flex-col gap-xl pb-4xl">
        {serverError ? <Alert tone="error">{serverError}</Alert> : null}
        <PhotoCard profile={profile} />

        <Card as="article" className="flex flex-col gap-lg" aria-labelledby="about-title">
          <h2 id="about-title" className="text-h4 text-on-surface">
            {t('about.title')}
          </h2>
          <dl className="grid gap-md rounded-md border border-outline bg-surface-alt p-lg sm:grid-cols-2">
            <div className="flex flex-col gap-xs">
              <dt className="flex items-center gap-xs text-caption text-on-surface-variant">
                <Lock className="size-4" strokeWidth={1.75} aria-hidden />
                {t('about.fullName')}
              </dt>
              <dd className="text-label-lg text-on-surface">{profile.fullName}</dd>
            </div>
            <div className="flex flex-col gap-xs">
              <dt className="flex items-center gap-xs text-caption text-on-surface-variant">
                <Lock className="size-4" strokeWidth={1.75} aria-hidden />
                {t(profile.kind === MemberKind.INTERN ? 'about.internId' : 'about.memberId')}
              </dt>
              <dd className="font-mono text-label-lg text-on-surface">{profile.memberId}</dd>
            </div>
            <p className="text-caption text-on-surface-variant sm:col-span-2">
              {t('about.managed')}
            </p>
          </dl>
          <TextField
            id="profile-headline"
            label={t('about.headline')}
            placeholder={t('about.headlinePlaceholder')}
            value={fields.headline}
            max={PROFILE_HEADLINE_MAX}
            error={errors.headline}
            onChange={(value) => set('headline', value)}
          />
          <TextField
            id="profile-bio"
            label={t('about.bio')}
            placeholder={t('about.bioPlaceholder')}
            value={fields.bio}
            max={PROFILE_BIO_MAX}
            error={errors.bio}
            multiline
            onChange={(value) => set('bio', value)}
          />
          <Field id="profile-district" label={t('about.district')} error={errors.district}>
            <Select
              id="profile-district"
              value={fields.district}
              aria-invalid={errors.district ? true : undefined}
              aria-describedby={describedBy('profile-district', { error: errors.district })}
              onChange={(event) => set('district', event.target.value)}
            >
              <option value="">{t('about.districtPlaceholder')}</option>
              {RWANDA_DISTRICTS.map((item) => (
                <option key={item.value} value={item.value}>
                  {t('about.districtOption', {
                    district: item.name,
                    province: t(`about.provinces.${item.province}`),
                  })}
                </option>
              ))}
            </Select>
          </Field>
        </Card>

        <Card as="article" className="flex flex-col gap-md" aria-labelledby="program-title">
          <div className="flex flex-wrap items-center justify-between gap-sm">
            <h2 id="program-title" className="text-h4 text-on-surface">
              {t('program.title')}
            </h2>
            <p className="flex items-center gap-xs text-caption text-on-surface-variant">
              <Lock className="size-4" strokeWidth={1.75} aria-hidden />
              {t('program.verified')}
            </p>
          </div>
          {programLabel ? (
            <p className="w-fit rounded-full bg-primary-container px-md py-xs text-label text-on-primary-container">
              {programLabel}
            </p>
          ) : (
            <p className="text-body-sm text-on-surface-variant">{t('program.none')}</p>
          )}
        </Card>

        <Card as="article" className="flex flex-col gap-md" aria-labelledby="visibility-title">
          <h2 id="visibility-title" className="text-h4 text-on-surface">
            {t('visibility.title')}
          </h2>
          <Switch
            id="profile-public"
            label={t('visibility.label')}
            description={t('visibility.description')}
            checked={fields.showPublicly}
            onCheckedChange={(checked) => set('showPublicly', checked)}
          />
          {profile.canPublish ? null : <Alert tone="info">{t('visibility.incomplete')}</Alert>}
        </Card>
      </div>

      <aside className="lg:sticky lg:top-xl" aria-labelledby="preview-title">
        <Card className="flex flex-col gap-lg">
          <div className="flex items-center justify-between gap-sm">
            <h2 id="preview-title" className="text-overline uppercase text-on-surface-variant">
              {t('preview.title')}
            </h2>
            <span className="rounded-full border border-outline px-sm py-xs text-caption text-on-surface-variant">
              {profile.isPublic ? t('preview.public') : t('preview.hidden')}
            </span>
          </div>
          <TalentCard
            privatePhoto
            talent={{
              fullName: profile.fullName,
              kind: profile.kind,
              photoUrl: profile.photoUrl,
              headline: fields.headline.trim() || null,
              location,
              skills: profile.skills,
              program: programLabel,
            }}
          />
          <Link href="/trainee/skills" className={buttonVariants({ variant: 'secondary' })}>
            {t('preview.manageSkills')}
          </Link>
          {profile.isPublic && profile.slug ? (
            <Link
              href={`/talent/${profile.slug}`}
              target="_blank"
              className="inline-flex min-h-11 items-center justify-center gap-xs rounded-sm text-label text-primary hover:underline focus-ring"
            >
              {t('preview.viewPublic')}
              <ExternalLink className="size-4" strokeWidth={1.75} aria-hidden />
              <span className="sr-only">{t('preview.newTab')}</span>
            </Link>
          ) : null}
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

function TextField({
  id,
  label,
  placeholder,
  value,
  max,
  error,
  multiline = false,
  onChange,
}: {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  max: number;
  error?: string;
  multiline?: boolean;
  onChange: (value: string) => void;
}) {
  const t = useTranslations('TraineeProfile.about');
  const props = {
    id,
    value,
    placeholder,
    maxLength: max,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy(id, { helper: true, error }),
  };
  return (
    <Field id={id} label={label} helper={t('count', { count: value.length, max })} error={error}>
      {multiline ? (
        <Textarea rows={5} {...props} onChange={(event) => onChange(event.target.value)} />
      ) : (
        <Input autoComplete="off" {...props} onChange={(event) => onChange(event.target.value)} />
      )}
    </Field>
  );
}

/** The photo saves as soon as it is chosen; the API checks its bytes again. */
function PhotoCard({ profile }: { profile: MyProfile }) {
  const t = useTranslations('TraineeProfile.photo');
  const notify = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, startBusy] = useTransition();

  const choose = (file: File | undefined) => {
    if (!file) return;
    const problem = imageProblem(file, PROFILE_PHOTO_UPLOAD.maxBytes);
    if (problem) {
      setError(t(problem));
      return;
    }
    setError(null);
    startBusy(async () => {
      const form = new FormData();
      form.set('photo', file);
      const result = await setPhotoAction(form);
      if (result.ok) notify(t('saved'), 'success');
      else setError(result.fieldErrors?.photo ?? result.message);
    });
  };

  const remove = () =>
    startBusy(async () => {
      const result = await removePhotoAction();
      if (result.ok) notify(t('removed'), 'success');
      else setError(result.message);
    });

  return (
    <Card as="article" className="flex flex-col gap-lg" aria-labelledby="photo-title">
      <div className="flex flex-col gap-xs">
        <h2 id="photo-title" className="text-h4 text-on-surface">
          {t('title')}
        </h2>
        <p className="text-body-sm text-on-surface-variant">{t('intro')}</p>
      </div>
      <div className="flex flex-col gap-lg sm:flex-row sm:items-center">
        {profile.photoUrl ? (
          <Avatar name={profile.fullName} src={profile.photoUrl} size="xl" unoptimized />
        ) : (
          <div className="flex size-30 flex-col items-center justify-center gap-xs rounded-full border-2 border-dashed border-outline-strong text-caption text-on-surface-variant">
            <User className="size-8" strokeWidth={1.75} aria-hidden />
            {t('none')}
          </div>
        )}
        <div className="flex flex-col gap-sm">
          <div className="flex flex-wrap gap-sm">
            <input
              ref={input}
              id="profile-photo"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              aria-describedby="profile-photo-helper"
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
              <Camera className="size-5" strokeWidth={1.75} aria-hidden />
              {busy ? t('uploading') : profile.photoUrl ? t('change') : t('add')}
            </Button>
            {profile.photoUrl ? (
              <Button type="button" variant="ghost" disabled={busy} onClick={remove}>
                <Trash2 className="size-5" strokeWidth={1.75} aria-hidden />
                {t('remove')}
              </Button>
            ) : null}
          </div>
          <p id="profile-photo-helper" className="text-caption text-on-surface-variant">
            {t('helper')}
          </p>
          {error ? (
            <p role="alert" className="text-caption text-error">
              {error}
            </p>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
