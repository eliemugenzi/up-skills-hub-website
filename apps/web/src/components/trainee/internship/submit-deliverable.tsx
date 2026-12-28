'use client';

import {
  type Deliverable,
  DELIVERABLE_FILE,
  DELIVERABLE_NOTE_MAX,
  DeliverableStatus,
} from '@up-skills-hub/shared';
import { Upload } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { submitDeliverableAction } from '@/app/trainee/internship/actions';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { FileUpload } from '@/components/ui/file-upload';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { OPEN_DELIVERABLE } from './internship-format';

const EXTENSIONS = DELIVERABLE_FILE.extensions.split(',');

/**
 * I2 "Submit a deliverable": pick the milestone, attach the file (checked
 * here for size and extension, and again from its bytes by the API) and an
 * optional note. Sending again replaces the earlier file.
 */
export function SubmitDeliverable({ deliverables }: { deliverables: Deliverable[] }) {
  const t = useTranslations('MyInternship.submit');
  const open = deliverables.filter((item) => OPEN_DELIVERABLE.has(item.status));
  const [show, setShow] = useState(false);
  const [deliverableId, setDeliverableId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const toast = useToast();

  if (!open.length) return null;
  // Changes requested first, then what's still to do.
  const first =
    open.find((item) => item.status === DeliverableStatus.CHANGES_REQUESTED) ??
    open.find((item) => item.status === DeliverableStatus.PENDING) ??
    open[0]!;
  const chosen = open.find((item) => item.id === deliverableId);

  const openDialog = () => {
    setDeliverableId(first.id);
    setFile(null);
    setNote('');
    setErrors({});
    setError(null);
    setShow(true);
  };

  const pick = (next: File | null) => {
    setFile(next);
    setErrors((current) => {
      const { file: _drop, ...rest } = current;
      if (!next) return rest;
      if (next.size > DELIVERABLE_FILE.maxBytes) return { ...rest, file: t('tooBig') };
      const name = next.name.toLowerCase();
      if (!EXTENSIONS.some((extension) => name.endsWith(extension))) {
        return { ...rest, file: t('wrongType') };
      }
      return rest;
    });
  };

  const submit = () => {
    if (!file) {
      setErrors((current) => ({ ...current, file: t('chooseFile') }));
      return;
    }
    if (errors.file) return;
    startTransition(async () => {
      setError(null);
      const form = new FormData();
      form.set('file', file);
      if (note.trim()) form.set('note', note.trim());
      const result = await submitDeliverableAction(deliverableId, form);
      if (result.ok) {
        setShow(false);
        toast(t('sent'));
      } else {
        setErrors(result.fieldErrors ?? {});
        if (!result.fieldErrors) setError(result.message);
      }
    });
  };

  return (
    <>
      <Button type="button" onClick={openDialog} className="self-start">
        <Upload className="size-4" strokeWidth={1.75} aria-hidden />
        {t('title')}
      </Button>
      <Dialog
        open={show}
        onClose={() => setShow(false)}
        title={t('title')}
        closeLabel={t('cancel')}
        footer={
          <>
            <Button type="button" variant="ghost" onClick={() => setShow(false)}>
              {t('cancel')}
            </Button>
            <Button type="button" onClick={submit} disabled={pending}>
              {t('send')}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-lg">
          {error ? <Alert tone="error">{error}</Alert> : null}
          <Field id="deliverable" label={t('deliverable')} required>
            <Select
              id="deliverable"
              value={deliverableId}
              onChange={(event) => setDeliverableId(event.target.value)}
            >
              {open.map((item, index) => (
                <option key={item.id} value={item.id}>
                  {index + 1}. {item.title}
                </option>
              ))}
            </Select>
          </Field>
          {chosen?.submission ? <Alert tone="info">{t('replaces')}</Alert> : null}
          <FileUpload
            id="deliverable-file"
            label={t('file')}
            required
            helper={t('fileHelp')}
            error={errors.file}
            accept={DELIVERABLE_FILE.extensions}
            file={file}
            onFileChange={pick}
            texts={{
              drop: t('drop'),
              browse: t('browse'),
              choose: t('choose'),
              remove: (name) => t('remove', { name }),
            }}
          />
          <Field
            id="deliverable-note"
            label={t('note')}
            optionalLabel={t('optional')}
            helper={t('noteHelp')}
            error={errors.note}
          >
            <Textarea
              id="deliverable-note"
              value={note}
              rows={3}
              maxLength={DELIVERABLE_NOTE_MAX}
              onChange={(event) => setNote(event.target.value)}
            />
          </Field>
        </div>
      </Dialog>
    </>
  );
}
