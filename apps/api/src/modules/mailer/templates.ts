import {
  ADMIN_CODE_MINUTES,
  type CourseMode,
  formatRwf,
  MemberKind,
  PASSWORD_RESET_MINUTES,
  type PaymentFrequency,
} from '@up-skills-hub/shared';

export interface EmailMessage {
  subject: string;
  text: string;
  html: string;
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

/** Plain paragraphs (and optionally one button-style link) in a minimal, accessible layout. */
function layout(paragraphs: string[], link?: { label: string; url: string }): string {
  const body = paragraphs.map((p) => `<p style="margin:0 0 16px">${escapeHtml(p)}</p>`).join('');
  const button = link
    ? `<p style="margin:24px 0"><a href="${escapeHtml(link.url)}" style="background:#0048A8;color:#ffffff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600">${escapeHtml(link.label)}</a></p><p style="margin:0 0 16px;font-size:13px;color:#555">Or copy this address into your browser: ${escapeHtml(link.url)}</p>`
    : '';
  return `<!doctype html><html lang="en"><body style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1a1a1a;max-width:560px;margin:0 auto;padding:24px">${body}${button}<p style="margin:32px 0 0;font-size:13px;color:#555">Up Skills Hub, Kigali</p></body></html>`;
}

/** FR-AUTH-06. */
export function passwordResetEmail(name: string, url: string): EmailMessage {
  const lines = [
    `Hello ${name},`,
    'We received a request to reset your Up Skills Hub password. Use the link below to choose a new one.',
    `The link expires in ${PASSWORD_RESET_MINUTES} minutes and can be used once. If you did not ask for this, you can ignore this email: your password stays the same.`,
  ];
  return {
    subject: 'Reset your Up Skills Hub password',
    text: `${lines.join('\n\n')}\n\n${url}\n`,
    html: layout(lines, { label: 'Set a new password', url }),
  };
}

/** FR-AUTH-09. */
/** The first admin account, created with `db:create-admin` (or on deploy from BOOTSTRAP_ADMIN_EMAIL). */
export function adminAccountEmail(password: string, loginUrl: string): EmailMessage {
  const lines = [
    'Hello,',
    'An Up Skills Hub admin account was created for this email address.',
    `Temporary password: ${password}`,
    'Log in on the staff login page with this email and password. We will email you a 6-digit code to finish logging in, then ask you to choose your own password.',
    'If you did not expect this email, tell your Up Skills Hub team straight away.',
  ];
  return {
    subject: 'Your Up Skills Hub admin account',
    text: `${lines.join('\n\n')}\n\n${loginUrl}\n`,
    html: layout(lines, { label: 'Go to staff login', url: loginUrl }),
  };
}

export function adminCodeEmail(code: string): EmailMessage {
  const lines = [
    `Your Up Skills Hub staff sign-in code is ${code}.`,
    `It expires in ${ADMIN_CODE_MINUTES} minutes. If you did not try to sign in, change your password and tell the team.`,
  ];
  return { subject: `${code} is your sign-in code`, text: lines.join('\n\n'), html: layout(lines) };
}

/** FR-AUTH-05: confirms an employer request was received. */
export function employerRequestReceivedEmail(contactPerson: string, company: string): EmailMessage {
  const lines = [
    `Hello ${contactPerson},`,
    `Thank you for registering ${company} as an employer on Up Skills Hub. We review every request within 1 working day.`,
    'Once approved, we will email your login details to this address.',
  ];
  return {
    subject: 'We received your employer request',
    text: lines.join('\n\n'),
    html: layout(lines),
  };
}

/** One chosen program as a line of text, e.g. "Web Design · Onsite · 70,000 RWF per month". */
export interface ChoiceLine {
  name: string;
  mode: CourseMode | null;
  fee: number | null;
  paymentFrequency: PaymentFrequency | null;
}

export function describeChoice(choice: ChoiceLine): string {
  const parts = [choice.name];
  if (choice.mode) parts.push(choice.mode === 'ONLINE' ? 'Online' : 'Onsite');
  if (choice.fee !== null && choice.paymentFrequency) {
    parts.push(
      `${formatRwf(choice.fee)} ${choice.paymentFrequency === 'ONCE' ? 'paid once' : 'per month'}`,
    );
  }
  return parts.join(' · ');
}

/** FR-CRD-05: confirms a registration to the applicant. */
export function registrationReceivedEmail(fullName: string, choices: ChoiceLine[]): EmailMessage {
  const lines = [
    `Hello ${fullName},`,
    'Thank you for registering with Up Skills Hub. We received your registration for:',
    ...choices.map((choice) => `• ${describeChoice(choice)}`),
    'Our team will call you within 1 working day to confirm your start date and payment. Your login details arrive by email once your registration is confirmed.',
  ];
  return {
    subject: 'We received your registration',
    text: lines.join('\n\n'),
    html: layout(lines),
  };
}

/** FR-CRD-05, FR-ADM-07: tells the Admin team about a new registration. */
export function newRegistrationEmail(
  applicant: { fullName: string; email: string; phone: string; academicInternship: boolean },
  choices: ChoiceLine[],
  inboxUrl: string,
): EmailMessage {
  const lines = [
    `New ${applicant.academicInternship ? 'intern' : 'trainee'} registration from ${applicant.fullName} (${applicant.email}, ${applicant.phone}).`,
    ...choices.map((choice) => `• ${describeChoice(choice)}`),
  ];
  return {
    subject: `New registration: ${applicant.fullName}`,
    text: `${lines.join('\n\n')}\n\n${inboxUrl}\n`,
    html: layout(lines, { label: 'Open the Admin dashboard', url: inboxUrl }),
  };
}

/**
 * FR-AUTH-01, FR-ADM-01: login details for a new trainee or intern. The
 * password is temporary: it must be changed at first login (FR-AUTH-03).
 */
export function traineeAccountEmail(
  account: { fullName: string; memberId: string; kind: MemberKind; password: string },
  choices: ChoiceLine[],
  loginUrl: string,
): EmailMessage {
  const role = account.kind === MemberKind.INTERN ? 'Intern' : 'Trainee';
  const lines = [
    `Hello ${account.fullName},`,
    `Welcome to Up Skills Hub! Your account is ready. You are enrolled in:`,
    ...choices.map((choice) => `• ${describeChoice(choice)}`),
    `Your ${role} ID: ${account.memberId}`,
    `Temporary password: ${account.password}`,
    'Log in with your ID and this password. You will be asked to choose your own password straight away.',
  ];
  return {
    subject: `Your Up Skills Hub ${role} ID: ${account.memberId}`,
    text: `${lines.join('\n\n')}\n\n${loginUrl}\n`,
    html: layout(lines, { label: 'Log in', url: loginUrl }),
  };
}

/** FR-ADM-01: tells an existing trainee about programs added from a new registration. */
export function programsAddedEmail(
  fullName: string,
  choices: ChoiceLine[],
  loginUrl: string,
): EmailMessage {
  const lines = [
    `Hello ${fullName},`,
    'We added these programs to your Up Skills Hub account:',
    ...choices.map((choice) => `• ${describeChoice(choice)}`),
    'Log in with your usual ID and password to see them.',
  ];
  return {
    subject: 'New programs on your Up Skills Hub account',
    text: `${lines.join('\n\n')}\n\n${loginUrl}\n`,
    html: layout(lines, { label: 'Log in', url: loginUrl }),
  };
}
