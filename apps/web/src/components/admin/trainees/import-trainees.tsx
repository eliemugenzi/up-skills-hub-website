'use client';

import {
  TRAINEE_IMPORT_COLUMNS,
  TRAINEE_IMPORT_MAX_BYTES,
  TRAINEE_IMPORT_OPTIONAL_COLUMNS,
  type TraineeImportResponse,
} from '@up-skills-hub/shared';
import { Download, Upload } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { importTraineesAction } from '@/app/admin/trainees/actions';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { FileUpload } from '@/components/ui/file-upload';
import { KIND_TONES } from './trainee-format';

const TEMPLATE = [
  [...TRAINEE_IMPORT_COLUMNS, ...TRAINEE_IMPORT_OPTIONAL_COLUMNS].join(','),
  'Aline Uwase,aline@example.com,0788 123 456,TRAINEE,Microsoft Excel for Business; AI for Business,ONSITE,',
  'Eric Ndayisaba,eric@example.com,0788 123 457,INTERN,,,ICT',
].join('\r\n');
const TEMPLATE_HREF = `data:text/csv;charset=utf-8,${encodeURIComponent(`\uFEFF${TEMPLATE}\r\n`)}`;

/**
 * Ad2 "Import CSV" (FR-ADM-01 bulk creation): the file is checked first and
 * every problem is listed by line; accounts are created only when the whole
 * file is valid and the Admin confirms.
 */
export function ImportTrainees() {
  const t = useTranslations('AdminTrainees');
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [result, setResult] = useState<TraineeImportResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const startOver = () => {
    setFile(null);
    setFileError(null);
    setResult(null);
    setError(null);
  };

  const send = (dryRun: boolean) =>
    startTransition(async () => {
      if (!file) return;
      setError(null);
      const body = new FormData();
      body.set('file', file);
      body.set('dryRun', String(dryRun));
      const response = await importTraineesAction(body);
      if (response.ok) setResult(response.data);
      else setError(response.fieldErrors?.file ?? response.message);
    });

  const invalidRows = result?.rows.filter((row) => row.errors.length).length ?? 0;
  const ready = result?.dryRun && !invalidRows && !result.fileErrors.length;
  const finished = result && !result.dryRun;

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        onClick={() => {
          startOver();
          setOpen(true);
        }}
      >
        <Upload className="size-5" strokeWidth={1.75} aria-hidden />
        {t('importCsv')}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={t('import.title')}
        closeLabel={t('close')}
        variant="viewer"
        footer={
          <div className="flex flex-col-reverse gap-sm sm:flex-row sm:justify-end">
            {finished ? (
              <>
                <Button type="button" variant="ghost" onClick={startOver}>
                  {t('import.startOver')}
                </Button>
                <Button type="button" onClick={() => setOpen(false)}>
                  {t('import.close')}
                </Button>
              </>
            ) : ready ? (
              <>
                <Button type="button" variant="ghost" onClick={startOver}>
                  {t('import.startOver')}
                </Button>
                <Button type="button" disabled={pending} onClick={() => send(false)}>
                  {pending
                    ? t('import.importing')
                    : t('import.submit', { count: result.rows.length })}
                </Button>
              </>
            ) : result ? (
              <Button type="button" onClick={startOver}>
                {t('import.startOver')}
              </Button>
            ) : (
              <Button type="button" disabled={!file || pending} onClick={() => send(true)}>
                {pending ? t('import.checking') : t('import.check')}
              </Button>
            )}
          </div>
        }
      >
        <div className="flex flex-col gap-lg">
          {!result ? (
            <>
              <p className="text-body-sm text-on-surface-variant">{t('import.intro')}</p>
              <a
                href={TEMPLATE_HREF}
                download="trainees-template.csv"
                className="inline-flex min-h-11 items-center gap-sm self-start rounded-md text-label text-primary hover:underline focus-ring"
              >
                <Download className="size-5" strokeWidth={1.75} aria-hidden />
                {t('import.template')}
              </a>
              <FileUpload
                id="trainee-import-file"
                label={t('import.file')}
                required
                helper={t('import.fileHelp')}
                error={fileError ?? undefined}
                accept=".csv,text/csv"
                file={file}
                onFileChange={(next) => {
                  setError(null);
                  if (
                    next &&
                    (!next.name.toLowerCase().endsWith('.csv') ||
                      next.size > TRAINEE_IMPORT_MAX_BYTES)
                  ) {
                    setFile(null);
                    setFileError(t('import.fileType'));
                    return;
                  }
                  setFileError(null);
                  setFile(next);
                }}
                texts={{
                  drop: t('import.drop'),
                  browse: t('import.browse'),
                  choose: t('import.choose'),
                  remove: (name) => t('import.remove', { name }),
                }}
              />
            </>
          ) : null}

          {error ? <Alert tone="error">{error}</Alert> : null}
          {result?.fileErrors.map((message) => (
            <Alert key={message} tone="error">
              {message}
            </Alert>
          ))}
          {result && !result.fileErrors.length ? (
            <Alert tone={finished || ready ? 'success' : 'error'}>
              <span role="status">
                {finished
                  ? t('import.done', { count: result.created })
                  : ready
                    ? t('import.ready', { count: result.rows.length })
                    : t('import.needsFixing', { count: invalidRows })}
              </span>
            </Alert>
          ) : null}

          {result?.rows.length ? (
            <div className="overflow-x-auto rounded-lg border border-outline">
              <table className="w-full text-left text-body-sm">
                <thead className="bg-surface-alt text-overline text-on-surface-variant uppercase">
                  <tr>
                    <th scope="col" className="px-md py-sm">
                      {t('import.columns.line')}
                    </th>
                    <th scope="col" className="px-md py-sm">
                      {t('import.columns.person')}
                    </th>
                    <th scope="col" className="px-md py-sm">
                      {t('import.columns.kind')}
                    </th>
                    <th scope="col" className="px-md py-sm">
                      {t('import.columns.programs')}
                    </th>
                    <th scope="col" className="px-md py-sm">
                      {t('import.columns.result')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline">
                  {result.rows.map((row) => (
                    <tr
                      key={row.line}
                      className={row.errors.length ? 'bg-error-container/40' : undefined}
                    >
                      <td className="px-md py-sm tabular-nums text-on-surface-variant">
                        {row.line}
                      </td>
                      <td className="px-md py-sm">
                        <span className="block text-label text-on-surface">
                          {row.fullName || '—'}
                        </span>
                        <span className="block text-caption break-all text-on-surface-variant">
                          {row.email}
                        </span>
                      </td>
                      <td className="px-md py-sm">
                        {row.kind ? (
                          <Badge tone={KIND_TONES[row.kind]}>{t(`kind.${row.kind}`)}</Badge>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-md py-sm text-on-surface">
                        {row.programs.join(', ') || '—'}
                      </td>
                      <td className="px-md py-sm">
                        {row.errors.length ? (
                          <ul className="flex flex-col gap-xs text-caption text-error">
                            {row.errors.map((message) => (
                              <li key={message}>{message}</li>
                            ))}
                          </ul>
                        ) : row.memberId ? (
                          <Badge tone="success">
                            {t('import.createdId', { memberId: row.memberId })}
                          </Badge>
                        ) : (
                          <Badge tone="success">{t('import.ok')}</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      </Dialog>
    </>
  );
}
