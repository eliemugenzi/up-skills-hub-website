'use client';

import {
  CERTIFICATE_REQUEST_LIMITS as LIMITS,
  type CertificateRequest,
  type CertificateRequestOption,
  certificateRequestInputSchema,
  formatDate,
  MemberKind,
  REQUEST_DOCUMENT,
  RequestDocumentKind,
} from '@up-skills-hub/shared';
import { Lock } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { type FormEvent, type ReactNode, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button, ButtonLink } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { describedBy, Field } from '@/components/ui/field';
import { FileUpload, formatFileSize } from '@/components/ui/file-upload';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { api } from '@/lib/api/client';

type Values = {
  enrolmentId: string;
  recipientName: string;
  startDate: string;
  endDate: string;
  projectName: string;
  projectDescription: string;
  accomplishments: string;
  projectLink: string;
  liveLink: string;
  declaration: boolean;
};
type Errors = Partial<Record<keyof Values | 'finalReport' | 'logbook', string>>;

const DOCUMENT_FIELDS = {
  [RequestDocumentKind.FINAL_REPORT]: 'finalReport',
  [RequestDocumentKind.LOGBOOK]: 'logbook',
} as const;

/**
 * T9 Request your certificate (FR-CRT-01..07), also used to edit or update a
 * request (FR-CRT-08, FR-CRT-10). The documents can be two 10 MB files, more
 * than a server action accepts, so the form posts straight to the API
 * through the web app's /api rewrite; the API checks everything again.
 */
export function RequestForm({
  memberId,
  kind,
  fullName,
  options,
  request,
  backHref,
}: {
  memberId: string;
  kind: MemberKind;
  fullName: string;
  /** Create: the programs they can request. */
  options: CertificateRequestOption[];
  /** Edit: the request being changed. */
  request?: CertificateRequest;
  backHref: string;
}) {
  const t = useTranslations('CertificateRequests.form');
  const tId = useTranslations('CertificateRequests.idLabel');
  const router = useRouter();
  const intern = kind === MemberKind.INTERN;
  const first = options[0];
  const [values, setValues] = useState<Values>(() =>
    request
      ? {
          enrolmentId: request.enrolmentId,
          recipientName: request.recipientName,
          startDate: request.startDate,
          endDate: request.endDate,
          projectName: request.projectName,
          projectDescription: request.projectDescription,
          accomplishments: request.accomplishments,
          projectLink: request.projectLink ?? '',
          liveLink: request.liveLink ?? '',
          declaration: false,
        }
      : {
          enrolmentId: first?.enrolmentId ?? '',
          recipientName: fullName.slice(0, LIMITS.recipientName),
          startDate: first?.startDate ?? '',
          endDate: first?.endDate ?? '',
          projectName: '',
          projectDescription: '',
          accomplishments: '',
          projectLink: '',
          liveLink: '',
          declaration: false,
        },
  );
  const [files, setFiles] = useState<Record<RequestDocumentKind, File | null>>({
    FINAL_REPORT: null,
    LOGBOOK: null,
  });
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const programLabel = request
    ? request.programLabel
    : options.find((option) => option.enrolmentId === values.enrolmentId)?.programLabel;
  const resubmit = request?.status === 'CHANGES_REQUESTED';
  const set = (field: keyof Values) => (event: { target: { value: string } }) => {
    setValues((current) => ({ ...current, [field]: event.target.value }));
    // An error goes away once the person edits the field it is about.
    setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));
  };

  const chooseProgram = (enrolmentId: string) => {
    const option = options.find((item) => item.enrolmentId === enrolmentId);
    setValues((current) => ({
      ...current,
      enrolmentId,
      startDate: option?.startDate ?? current.startDate,
      endDate: option?.endDate ?? current.endDate,
    }));
  };

  const chooseFile = (docKind: RequestDocumentKind) => (file: File | null) => {
    const field = DOCUMENT_FIELDS[docKind];
    let error: string | undefined;
    if (file && file.size > REQUEST_DOCUMENT.maxBytes) error = t('fileSize');
    else if (
      file &&
      !REQUEST_DOCUMENT.extensions.some((ext) => file.name.toLowerCase().endsWith(ext))
    ) {
      error = t('fileType');
    }
    setErrors((current) => ({ ...current, [field]: error }));
    setFiles((current) => ({ ...current, [docKind]: error ? null : file }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setMessage(null);
    const parsed = certificateRequestInputSchema.safeParse(values);
    const found: Errors = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as keyof Errors;
        found[field] ??= issue.message;
      }
    }
    if (intern) {
      for (const docKind of Object.values(RequestDocumentKind)) {
        const existing = request?.documents.some((doc) => doc.kind === docKind);
        if (!files[docKind] && !existing) found[DOCUMENT_FIELDS[docKind]] = t('fileRequired');
      }
    }
    setErrors(found);
    if (Object.keys(found).length) {
      setMessage(t('failed'));
      focusFirstError(found);
      return;
    }

    const body = new FormData();
    for (const [key, value] of Object.entries(values)) body.set(key, String(value));
    if (intern) {
      for (const [docKind, file] of Object.entries(files)) {
        if (file) body.set(DOCUMENT_FIELDS[docKind as RequestDocumentKind], file);
      }
    }
    setPending(true);
    try {
      const result = request
        ? await api.PUT('/api/trainee/certificate-requests/{id}', {
            params: { path: { id: request.id } },
            body: {} as never,
            bodySerializer: () => body,
          })
        : await api.POST('/api/trainee/certificate-requests', {
            body: {} as never,
            bodySerializer: () => body,
          });
      if (result.data) {
        router.push(
          `/trainee/certificates/requests/${result.data.request.id}?${request ? 'updated' : 'sent'}=1`,
        );
        router.refresh();
        return;
      }
      const error = result.error as { message?: string; details?: unknown } | undefined;
      const fromApi = errorsFrom(error?.details);
      setErrors(fromApi);
      setMessage(error?.message ?? t('failed'));
      focusFirstError(fromApi);
    } catch {
      setMessage(t('network'));
    }
    setPending(false);
  };

  const counter = (value: string, max: number) => (
    <span className="text-caption text-on-surface-variant tabular-nums">
      {t('count', { count: value.length.toLocaleString('en'), max: max.toLocaleString('en') })}
    </span>
  );
  const textArea = (field: 'projectDescription' | 'accomplishments', max: number) => {
    const id = `request-${field}`;
    return (
      <div className="flex flex-col gap-xs">
        <div className="flex items-end justify-between gap-md">
          <label htmlFor={id} className="text-label text-on-surface">
            {t(field)}
            <span className="text-error" aria-hidden>
              {' '}
              *
            </span>
          </label>
          {counter(values[field], max)}
        </div>
        <Textarea
          id={id}
          value={values[field]}
          onChange={set(field)}
          maxLength={max}
          rows={4}
          placeholder={t(`${field}Placeholder`)}
          aria-required
          aria-invalid={errors[field] ? true : undefined}
          aria-describedby={describedBy(id, { error: errors[field] })}
          className="min-h-28"
        />
        {errors[field] ? (
          <p id={`${id}-error`} className="text-caption text-error">
            {errors[field]}
          </p>
        ) : null}
      </div>
    );
  };
  const text = (
    field: 'recipientName' | 'projectName' | 'projectLink' | 'liveLink',
    options: {
      max: number;
      required?: boolean;
      helper?: string;
      placeholder?: string;
      type?: string;
    },
  ) => {
    const id = `request-${field}`;
    return (
      <Field
        id={id}
        label={t(field)}
        required={options.required}
        optionalLabel={options.required ? undefined : t('optional')}
        helper={options.helper}
        error={errors[field]}
      >
        <Input
          id={id}
          type={options.type ?? 'text'}
          value={values[field]}
          onChange={set(field)}
          maxLength={options.max}
          placeholder={options.placeholder}
          autoComplete="off"
          aria-required={options.required || undefined}
          aria-invalid={errors[field] ? true : undefined}
          aria-describedby={describedBy(id, { helper: options.helper, error: errors[field] })}
        />
      </Field>
    );
  };
  const date = (field: 'startDate' | 'endDate') => {
    const id = `request-${field}`;
    return (
      <Field id={id} label={t(field)} required error={errors[field]}>
        <Input
          id={id}
          type="date"
          value={values[field]}
          onChange={set(field)}
          aria-required
          aria-invalid={errors[field] ? true : undefined}
          aria-describedby={describedBy(id, { error: errors[field] })}
        />
      </Field>
    );
  };

  let step = 0;
  return (
    <form onSubmit={submit} noValidate className="flex max-w-form-wide flex-col gap-xl">
      <p className="text-caption text-on-surface-variant">{t('required')}</p>
      {message ? <Alert tone="error">{message}</Alert> : null}

      <Section step={++step} title={t('sections.person')}>
        <div className="grid gap-lg sm:grid-cols-2">
          {text('recipientName', {
            max: LIMITS.recipientName,
            required: true,
            helper: t('recipientNameHelp'),
          })}
          <Field id="request-member-id" label={tId(kind)} helper={t('memberIdHelp')}>
            <Input
              id="request-member-id"
              value={memberId}
              readOnly
              aria-readonly
              suffix={<Lock className="size-5" strokeWidth={1.75} aria-hidden />}
              aria-describedby="request-member-id-helper"
              className="font-mono"
            />
          </Field>
        </div>
        {request ? (
          <Field id="request-program" label={t('program')} helper={t('programFixed')}>
            <Input
              id="request-program"
              value={request.programLabel}
              readOnly
              aria-readonly
              aria-describedby="request-program-helper"
            />
          </Field>
        ) : (
          <Field id="request-program" label={t('program')} required error={errors.enrolmentId}>
            <Select
              id="request-program"
              value={values.enrolmentId}
              onChange={(event) => chooseProgram(event.target.value)}
              aria-required
              aria-invalid={errors.enrolmentId ? true : undefined}
            >
              {options.map((option) => (
                <option key={option.enrolmentId} value={option.enrolmentId}>
                  {option.programLabel}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <div className="grid gap-lg sm:grid-cols-2">
          {date('startDate')}
          {date('endDate')}
        </div>
      </Section>

      <Section step={++step} title={t('sections.completion')}>
        {text('projectName', {
          max: LIMITS.projectName,
          required: true,
          placeholder: t('projectNamePlaceholder'),
        })}
        {textArea('projectDescription', LIMITS.projectDescription)}
        {textArea('accomplishments', LIMITS.accomplishments)}
        <div className="grid gap-lg sm:grid-cols-2">
          {text('projectLink', {
            max: LIMITS.link,
            type: 'url',
            placeholder: t('linkPlaceholder'),
          })}
          {text('liveLink', { max: LIMITS.link, type: 'url', placeholder: t('linkPlaceholder') })}
        </div>
      </Section>

      {intern ? (
        <Section step={++step} title={t('sections.documents')}>
          {Object.values(RequestDocumentKind).map((docKind) => {
            const field = DOCUMENT_FIELDS[docKind];
            const existing = request?.documents.find((doc) => doc.kind === docKind);
            return (
              <FileUpload
                key={docKind}
                id={`request-${field}`}
                label={t(field)}
                required={!existing}
                optionalLabel={existing ? t('optional') : undefined}
                helper={
                  existing
                    ? t('currentDocument', {
                        name: existing.name,
                        size: formatFileSize(existing.size),
                      })
                    : t('documentHelp')
                }
                accept={REQUEST_DOCUMENT.extensions.join(',')}
                file={files[docKind]}
                onFileChange={chooseFile(docKind)}
                error={errors[field]}
                variant={existing ? 'compact' : 'dropzone'}
                texts={{
                  drop: t('drop'),
                  browse: t('browse'),
                  choose: t('choose'),
                  remove: (name) => t('remove', { name }),
                }}
              />
            );
          })}
        </Section>
      ) : null}

      <Section step={++step} title={t('sections.declaration')}>
        <div className="flex flex-col gap-xs">
          <Checkbox
            id="request-declaration"
            checked={values.declaration}
            onChange={(event) => {
              setValues((current) => ({ ...current, declaration: event.target.checked }));
              setErrors((current) => ({ ...current, declaration: undefined }));
            }}
            label={t('declaration')}
            aria-required
            aria-invalid={errors.declaration ? true : undefined}
            aria-describedby={errors.declaration ? 'request-declaration-error' : undefined}
          />
          {errors.declaration ? (
            <p id="request-declaration-error" className="text-caption text-error">
              {errors.declaration}
            </p>
          ) : null}
        </div>
      </Section>

      <Section step={++step} title={t('sections.preview')}>
        <div
          aria-live="polite"
          className="flex flex-col items-center gap-sm rounded-md border border-outline bg-surface-alt p-xl text-center"
        >
          <p className="text-overline text-on-surface-variant uppercase">{t('previewOverline')}</p>
          <p className="text-h3 break-words text-on-surface">
            {values.recipientName.trim() || fullName}
          </p>
          <p className="max-w-prose text-body-sm text-on-surface-variant">
            {programLabel ? t('previewText', { program: programLabel }) : t('previewEmpty')}
          </p>
          {values.startDate && values.endDate ? (
            <p className="text-caption text-on-surface-variant">
              {formatDate(values.startDate)} – {formatDate(values.endDate)}
            </p>
          ) : null}
        </div>
      </Section>

      <div className="flex flex-col-reverse gap-md sm:flex-row sm:justify-end">
        <ButtonLink href={backHref} variant="secondary">
          {t('cancel')}
        </ButtonLink>
        <Button type="submit" disabled={pending} aria-busy={pending || undefined}>
          {pending ? t('sending') : request ? (resubmit ? t('resubmit') : t('save')) : t('submit')}
        </Button>
      </div>
    </form>
  );
}

function Section({ step, title, children }: { step: number; title: string; children: ReactNode }) {
  const id = `request-section-${step}`;
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-lg rounded-lg border border-outline bg-surface p-lg sm:p-xl"
    >
      <h2
        id={id}
        className="flex items-center gap-md border-b border-outline pb-md text-h4 text-on-surface"
      >
        <span
          aria-hidden
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-container text-label text-on-primary-container"
        >
          {step}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function errorsFrom(details: unknown): Errors {
  const found: Errors = {};
  if (!Array.isArray(details)) return found;
  for (const issue of details as { path?: unknown[]; message?: string }[]) {
    const field = issue.path?.[0];
    if (typeof field === 'string' && issue.message) found[field as keyof Errors] ??= issue.message;
  }
  return found;
}

function focusFirstError(errors: Errors) {
  const field = Object.keys(errors)[0];
  if (!field) return;
  requestAnimationFrame(() => document.getElementById(`request-${field}`)?.focus());
}
