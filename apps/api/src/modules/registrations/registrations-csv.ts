import { type RegistrationDetail } from '@up-skills-hub/shared';
import { choiceName } from './registration.views';

/**
 * One CSV cell. Quotes when needed, and stops spreadsheet formula injection:
 * a value starting with =, +, -, @, tab or carriage return gets a leading
 * apostrophe, so Excel or Sheets shows it as text instead of running it.
 * Names and messages come from the public form, so this matters.
 */
export function csvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  let text = String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

const COLUMNS = [
  'Submitted',
  'Status',
  'Track',
  'Full name',
  'Email',
  'Phone',
  'Programs',
  'Member ID',
  'Fee paid (RWF)',
  'Payment method',
  'Payment reference',
  'Paid on',
] as const;

/** FR-ADM-07 export: one row per registration, opened cleanly by Excel (UTF-8 with BOM, CRLF). */
export function registrationsCsv(registrations: RegistrationDetail[]): string {
  const rows = registrations.map((registration) => [
    registration.createdAt,
    registration.status,
    registration.track,
    registration.fullName,
    registration.email,
    registration.phone,
    registration.choices
      .map((choice) => [choiceName(choice), choice.mode].filter(Boolean).join(' · '))
      .join('; '),
    registration.memberId,
    registration.payment?.amount,
    registration.payment?.method,
    registration.payment?.reference,
    registration.payment?.paidOn,
  ]);
  const lines = [COLUMNS, ...rows].map((row) => row.map(csvCell).join(','));
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
