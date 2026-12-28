'use client';
import { type CertificateCandidate, kigaliToday } from '@up-skills-hub/shared';
import { Plus, Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState, useTransition } from 'react';
import {
  generateCertificateAction,
  searchCandidatesAction,
} from '@/app/admin/certificates/actions';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { describedBy, Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';
import { CertificateFields, type CertificateFieldValues } from './certificate-fields';
import { CertificatePreview } from './certificate-preview';

const EMPTY: CertificateFieldValues = {
  recipientName: '',
  programLabel: '',
  startDate: '',
  endDate: '',
  issueDate: '',
};

/**
 * FR-CRT-33 Generate certificate: pick a person (they need an account, since
 * the certificate carries their Trainee or Intern ID), one of their programs,
 * then the printed fields, with a live preview of the page.
 */
export function GenerateCertificate() {
  const t = useTranslations('AdminCertificates');
  const f = useTranslations('AdminCertificates.generateForm');
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  // Results are kept with the text they answer, so stale ones are never shown.
  const [found, setFound] = useState<{ text: string; candidates: CertificateCandidate[] } | null>(
    null,
  );
  const [person, setPerson] = useState<CertificateCandidate | null>(null);
  const [enrolmentId, setEnrolmentId] = useState('');
  const [values, setValues] = useState<CertificateFieldValues>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const text = query.trim();
  const searchable = !person && text.length >= 2;
  const results = searchable && found?.text === text ? found.candidates : null;
  const searching = searchable && !results;

  useEffect(() => {
    if (!searchable) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const result = await searchCandidatesAction(text);
      if (!cancelled) setFound({ text, candidates: result.ok ? result.data.candidates : [] });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [text, searchable]);

  const reset = () => {
    setQuery('');
    setFound(null);
    setPerson(null);
    setEnrolmentId('');
    setValues(EMPTY);
    setErrors({});
    setMessage(null);
  };

  const choosePerson = (candidate: CertificateCandidate) => {
    setPerson(candidate);
    const first = candidate.enrolments.find((enrolment) => !enrolment.hasValidCertificate);
    chooseProgram(candidate, first?.enrolmentId ?? '');
  };

  const chooseProgram = (candidate: CertificateCandidate, id: string) => {
    setEnrolmentId(id);
    const enrolment = candidate.enrolments.find((item) => item.enrolmentId === id);
    const today = kigaliToday();
    setValues({
      recipientName: candidate.fullName,
      programLabel: enrolment?.programLabel ?? '',
      startDate: enrolment?.startedOn ?? '',
      endDate: enrolment?.completedOn ?? today,
      issueDate: today,
    });
    setErrors({});
  };

  const submit = () => {
    setMessage(null);
    startTransition(async () => {
      const result = await generateCertificateAction({ ...values, enrolmentId });
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        setMessage(result.message);
        return;
      }
      toast(f('issued', { number: result.data.certificate.number, name: person?.fullName ?? '' }));
      setOpen(false);
      reset();
      router.refresh();
    });
  };

  const searchId = 'generate-person';
  const ready = Boolean(person && enrolmentId);

  return (
    <>
      <Button type="button" onClick={() => setOpen(true)}>
        <Plus className="size-5" strokeWidth={1.75} aria-hidden />
        {t('generate')}
      </Button>
      <Dialog
        open={open}
        onClose={() => {
          setOpen(false);
          reset();
        }}
        variant="side"
        title={f('title')}
        closeLabel={f('cancel')}
        footer={
          <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setOpen(false);
                reset();
              }}
            >
              {f('cancel')}
            </Button>
            <Button type="button" onClick={submit} disabled={!ready || pending}>
              {pending ? f('submitting') : f('submit')}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-lg">
          {message ? <Alert tone="error">{message}</Alert> : null}
          {person ? (
            <div className="flex items-center justify-between gap-md rounded-md border border-outline bg-surface-alt p-md">
              <div className="flex min-w-0 flex-col">
                <span className="text-label text-on-surface">{person.fullName}</span>
                <span className="font-mono text-caption text-on-surface-variant">
                  {person.memberId}
                </span>
              </div>
              <Button type="button" variant="ghost" onClick={reset}>
                {f('change')}
              </Button>
            </div>
          ) : (
            <Field id={searchId} label={f('person')} helper={f('personHelp')} required>
              <Input
                id={searchId}
                type="search"
                autoComplete="off"
                value={query}
                prefix={<Search strokeWidth={1.75} aria-hidden />}
                placeholder={f('personPlaceholder')}
                onChange={(event) => setQuery(event.target.value)}
                aria-describedby={describedBy(searchId, { helper: true })}
              />
            </Field>
          )}
          {!person && (searching || results) ? (
            <div aria-live="polite" className="flex flex-col gap-xs">
              {searching ? (
                <p className="text-body-sm text-on-surface-variant">{f('searching')}</p>
              ) : results && results.length ? (
                <ul aria-label={f('results')} className="flex flex-col gap-xs">
                  {results.map((candidate) => (
                    <li key={candidate.traineeId}>
                      <button
                        type="button"
                        onClick={() => choosePerson(candidate)}
                        className="flex min-h-11 w-full flex-col rounded-md border border-outline bg-surface px-md py-sm text-left hover:bg-surface-alt focus-ring"
                      >
                        <span className="text-label text-on-surface">{candidate.fullName}</span>
                        <span className="font-mono text-caption text-on-surface-variant">
                          {candidate.memberId}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-body-sm text-on-surface-variant">{f('noMatches')}</p>
              )}
            </div>
          ) : null}
          {person ? (
            person.enrolments.length ? (
              <>
                <Field
                  id="generate-program"
                  label={f('program')}
                  error={errors.enrolmentId}
                  required
                >
                  <Select
                    id="generate-program"
                    value={enrolmentId}
                    aria-required
                    onChange={(event) => chooseProgram(person, event.target.value)}
                  >
                    <option value="" disabled>
                      {f('programPlaceholder')}
                    </option>
                    {person.enrolments.map((enrolment) => (
                      <option
                        key={enrolment.enrolmentId}
                        value={enrolment.enrolmentId}
                        disabled={enrolment.hasValidCertificate}
                      >
                        {enrolment.hasValidCertificate
                          ? f('hasCertificate', { program: enrolment.programLabel })
                          : enrolment.programLabel}
                      </option>
                    ))}
                  </Select>
                </Field>
                {enrolmentId ? (
                  <CertificateFields
                    prefix="generate"
                    values={values}
                    errors={errors}
                    onChange={setValues}
                  />
                ) : null}
              </>
            ) : (
              <Alert tone="info">{f('noPrograms')}</Alert>
            )
          ) : null}
          <CertificatePreview input={ready ? { enrolmentId, ...values } : null} />
        </div>
      </Dialog>
    </>
  );
}
