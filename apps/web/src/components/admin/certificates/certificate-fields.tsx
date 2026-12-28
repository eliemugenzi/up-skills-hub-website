'use client';
import { CERTIFICATE_LABEL_MAX, CERTIFICATE_NAME_MAX } from '@up-skills-hub/shared';
import { useTranslations } from 'next-intl';
import { describedBy, Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';

export type CertificateFieldValues = {
  recipientName: string;
  programLabel: string;
  startDate: string;
  endDate: string;
  issueDate?: string;
};

/** The printed fields, shared by Generate and Edit (FR-CRT-33, FR-CRT-34). */
export function CertificateFields({
  prefix,
  values,
  errors,
  onChange,
}: {
  prefix: string;
  values: CertificateFieldValues;
  errors: Record<string, string | undefined>;
  onChange: (values: CertificateFieldValues) => void;
}) {
  const t = useTranslations('AdminCertificates.generateForm');
  const set = (field: keyof CertificateFieldValues) => (event: { target: { value: string } }) =>
    onChange({ ...values, [field]: event.target.value });
  const text = (
    field: 'recipientName' | 'programLabel',
    label: string,
    helper: string,
    max: number,
  ) => {
    const id = `${prefix}-${field}`;
    return (
      <Field id={id} label={label} helper={helper} error={errors[field]} required>
        <Input
          id={id}
          value={values[field]}
          maxLength={max}
          autoComplete="off"
          onChange={set(field)}
          aria-required
          aria-invalid={errors[field] ? true : undefined}
          aria-describedby={describedBy(id, { helper, error: errors[field] })}
        />
      </Field>
    );
  };
  const date = (field: 'startDate' | 'endDate' | 'issueDate', label: string) => {
    const id = `${prefix}-${field}`;
    return (
      <Field id={id} label={label} error={errors[field]} required>
        <Input
          id={id}
          type="date"
          value={values[field] ?? ''}
          onChange={set(field)}
          aria-required
          aria-invalid={errors[field] ? true : undefined}
          aria-describedby={describedBy(id, { error: errors[field] })}
        />
      </Field>
    );
  };
  return (
    <>
      {text('recipientName', t('name'), t('nameHelp'), CERTIFICATE_NAME_MAX)}
      {text('programLabel', t('label'), t('labelHelp'), CERTIFICATE_LABEL_MAX)}
      <div className="grid gap-lg sm:grid-cols-2">
        {date('startDate', t('startDate'))}
        {date('endDate', t('endDate'))}
      </div>
      {values.issueDate === undefined ? null : date('issueDate', t('issueDate'))}
    </>
  );
}
