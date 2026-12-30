import {
  ADMIN_CODE_MINUTES,
  formatRwf,
  MemberKind,
  PASSWORD_RESET_MINUTES,
  formatPhone,
} from '@up-skills-hub/shared';
import { type ChoiceLine, email, type EmailMessage } from './email-layout';

export { type ChoiceLine, describeChoice, type EmailMessage } from './email-layout';

/*
 * Every email the API sends. Each is a list of blocks from email-layout.ts;
 * MailerService wraps them in the branded frame (logo, card, green footer)
 * and sends the plain-text version alongside.
 */

/** FR-AUTH-06. */
export function passwordResetEmail(name: string, url: string): EmailMessage {
  return email(
    'Reset your Up Skills Hub password',
    `Choose a new password. The link works for ${PASSWORD_RESET_MINUTES} minutes.`,
    [
      { type: 'heading', overline: 'Password reset', text: 'Reset your password' },
      { type: 'paragraph', text: `Hello ${name},` },
      {
        type: 'paragraph',
        text: 'We received a request to reset your Up Skills Hub password. Use the button below to choose a new one.',
      },
      { type: 'button', label: 'Set a new password', url },
      {
        type: 'note',
        text: `The link expires in ${PASSWORD_RESET_MINUTES} minutes and can be used once. If you did not ask for this, you can ignore this email: your password stays the same.`,
      },
    ],
  );
}

/** The first admin account, created with `db:create-admin` (or on deploy from BOOTSTRAP_ADMIN_EMAIL). */
export function adminAccountEmail(
  password: string,
  loginUrl: string,
  name: string | null = null,
): EmailMessage {
  return email(
    'Your Up Skills Hub admin account',
    'Your admin account is ready. Log in with the temporary password inside.',
    [
      { type: 'heading', overline: 'Staff account', text: 'Your admin account is ready' },
      { type: 'paragraph', text: name ? `Hello ${name},` : 'Hello,' },
      {
        type: 'paragraph',
        text: 'An Up Skills Hub admin account was created for this email address.',
      },
      {
        type: 'details',
        rows: [{ label: 'Temporary password', value: password, mono: true }],
      },
      {
        type: 'paragraph',
        text: 'Log in on the staff login page with this email and password. We will email you a 6-digit code to finish logging in, then ask you to choose your own password.',
      },
      { type: 'button', label: 'Go to staff login', url: loginUrl },
      {
        type: 'note',
        text: 'If you did not expect this email, tell your Up Skills Hub team straight away.',
      },
    ],
  );
}

/** AD11 "Resend login details" for a staff account (FR-ADM-10). */
export function adminNewPasswordEmail(
  account: { name: string | null; email: string; password: string },
  loginUrl: string,
): EmailMessage {
  return email(
    'Your new Up Skills Hub staff login details',
    'A new temporary password for your staff account.',
    [
      { type: 'heading', overline: 'Staff account', text: 'Your new temporary password' },
      { type: 'paragraph', text: account.name ? `Hello ${account.name},` : 'Hello,' },
      {
        type: 'paragraph',
        text: 'Another Up Skills Hub admin set a new temporary password for your staff account. Your old password no longer works, and you were signed out everywhere.',
      },
      {
        type: 'details',
        rows: [
          { label: 'Email', value: account.email },
          { label: 'Temporary password', value: account.password, mono: true },
        ],
      },
      {
        type: 'paragraph',
        text: 'Log in on the staff login page with this password. We will email you a 6-digit code to finish logging in, then ask you to choose your own password.',
      },
      { type: 'button', label: 'Go to staff login', url: loginUrl },
      {
        type: 'note',
        text: 'If you did not expect this email, tell your Up Skills Hub team straight away.',
      },
    ],
  );
}

/** FR-AUTH-09. */
export function adminCodeEmail(code: string): EmailMessage {
  return email(
    `${code} is your sign-in code`,
    `Enter it on the staff login page. It expires in ${ADMIN_CODE_MINUTES} minutes.`,
    [
      { type: 'heading', overline: 'Staff sign-in', text: 'Your sign-in code' },
      { type: 'code', label: 'Your Up Skills Hub staff sign-in code', code },
      { type: 'paragraph', text: 'Enter this code on the staff login page to finish logging in.' },
      {
        type: 'note',
        text: `It expires in ${ADMIN_CODE_MINUTES} minutes. If you did not try to sign in, change your password and tell the team.`,
      },
    ],
  );
}

/** FR-AUTH-05: confirms an employer request was received. */
export function employerRequestReceivedEmail(contactPerson: string, company: string): EmailMessage {
  return email(
    'We received your employer request',
    `We review every request within 1 working day.`,
    [
      { type: 'heading', overline: 'Employer account', text: 'We received your request' },
      { type: 'paragraph', text: `Hello ${contactPerson},` },
      {
        type: 'status',
        tone: 'warning',
        label: 'Under review',
        text: `Thank you for registering ${company} as an employer on Up Skills Hub. We review every request within 1 working day.`,
      },
      {
        type: 'paragraph',
        text: 'Once approved, we will email your login details to this address.',
      },
    ],
  );
}

/**
 * FR-ADM-02, FR-AUTH-04: the request was approved. The password is temporary:
 * it must be changed at first login (FR-AUTH-03).
 */
export function employerApprovedEmail(
  account: { contactPerson: string; company: string; email: string; password: string },
  loginUrl: string,
): EmailMessage {
  return email(
    'Your employer account is approved',
    `${account.company} can now log in to Up Skills Hub.`,
    [
      { type: 'heading', overline: 'Employer account', text: 'Your account is approved' },
      { type: 'paragraph', text: `Hello ${account.contactPerson},` },
      {
        type: 'status',
        tone: 'success',
        label: 'Approved',
        text: `${account.company} is now an approved employer on Up Skills Hub.`,
      },
      {
        type: 'details',
        rows: [
          { label: 'Email', value: account.email },
          { label: 'Temporary password', value: account.password, mono: true },
        ],
      },
      {
        type: 'paragraph',
        text: 'Log in with your email and this password. You will be asked to choose your own password straight away.',
      },
      { type: 'button', label: 'Log in', url: loginUrl },
    ],
  );
}

/** FR-ADM-02: the request was turned down, with the Admin's reason. */
export function employerRejectedEmail(
  contactPerson: string,
  company: string,
  reason: string,
  contactUrl: string,
): EmailMessage {
  return email(
    'About your employer request',
    `We could not approve the employer request for ${company}.`,
    [
      { type: 'heading', overline: 'Employer account', text: 'We could not approve your request' },
      { type: 'paragraph', text: `Hello ${contactPerson},` },
      {
        type: 'paragraph',
        text: `Thank you for your interest in Up Skills Hub. We reviewed the employer request for ${company} and could not approve it.`,
      },
      { type: 'status', tone: 'warning', label: 'Reason', text: reason },
      {
        type: 'paragraph',
        text: 'You can send a new request with the same email once this is resolved, or contact us with any questions.',
      },
      { type: 'button', label: 'Contact Up Skills Hub', url: contactUrl },
    ],
  );
}

/**
 * FR-ADM-02: new login details for an approved employer ("Resend login
 * details"). Old sessions are signed out; a new password is chosen at login.
 */
export function employerNewPasswordEmail(
  account: { contactPerson: string; email: string; password: string },
  loginUrl: string,
): EmailMessage {
  return email(
    'Your new Up Skills Hub login details',
    'A new temporary password for your employer account.',
    [
      { type: 'heading', overline: 'Login details', text: 'Your new temporary password' },
      { type: 'paragraph', text: `Hello ${account.contactPerson},` },
      {
        type: 'paragraph',
        text: 'Up Skills Hub staff set a new temporary password for your employer account. Your old password no longer works.',
      },
      {
        type: 'details',
        rows: [
          { label: 'Email', value: account.email },
          { label: 'Temporary password', value: account.password, mono: true },
        ],
      },
      {
        type: 'paragraph',
        text: 'Log in with your email and this password, then choose your own password. If you did not ask for this, contact Up Skills Hub.',
      },
      { type: 'button', label: 'Log in', url: loginUrl },
    ],
  );
}

/** FR-CRD-05: confirms a registration to the applicant. */
export function registrationReceivedEmail(fullName: string, choices: ChoiceLine[]): EmailMessage {
  return email(
    'We received your registration',
    'Our team will call you within 1 working day to confirm your start date.',
    [
      { type: 'heading', overline: 'Registration', text: 'We received your registration' },
      { type: 'paragraph', text: `Hello ${fullName},` },
      {
        type: 'paragraph',
        text: 'Thank you for registering with Up Skills Hub. We received your registration for:',
      },
      { type: 'programs', items: choices },
      {
        type: 'status',
        tone: 'info',
        label: 'Next step',
        text: 'Our team will call you within 1 working day to confirm your start date and payment. Your login details arrive by email once your registration is confirmed.',
      },
    ],
  );
}

/** FR-CRD-05, FR-ADM-07: tells the Admin team about a new registration. */
export function newRegistrationEmail(
  applicant: { fullName: string; email: string; phone: string; academicInternship: boolean },
  choices: ChoiceLine[],
  inboxUrl: string,
): EmailMessage {
  const kind = applicant.academicInternship ? 'intern' : 'trainee';
  return email(
    `New registration: ${applicant.fullName}`,
    `New ${kind} registration from ${applicant.fullName}.`,
    [
      { type: 'heading', overline: 'Admin', text: `New ${kind} registration` },
      {
        type: 'details',
        rows: [
          { label: 'Name', value: applicant.fullName },
          { label: 'Email', value: applicant.email },
          { label: 'Phone', value: formatPhone(applicant.phone) },
        ],
      },
      { type: 'programs', items: choices },
      { type: 'button', label: 'Open the Admin dashboard', url: inboxUrl },
    ],
  );
}

/**
 * AD10 (FR-SRV-02, FR-CNT-02): tells staff a contact message or service
 * request arrived. Only the facts needed to triage; the full text is in the
 * inbox. `subjectLine` is the contact subject or the service's name.
 */
export function newInboxMessageEmail(
  item: {
    kind: 'CONTACT' | 'SERVICE_REQUEST';
    fullName: string;
    email: string;
    phone: string | null;
    subjectLine: string;
    organisation: string | null;
  },
  itemUrl: string,
): EmailMessage {
  const contact = item.kind === 'CONTACT';
  const rows = [
    { label: 'From', value: item.fullName },
    ...(item.organisation ? [{ label: 'Organisation', value: item.organisation }] : []),
    { label: 'Email', value: item.email },
    ...(item.phone ? [{ label: 'Phone', value: formatPhone(item.phone) }] : []),
    { label: contact ? 'Subject' : 'Service', value: item.subjectLine },
  ];
  return email(
    contact ? `New message: ${item.subjectLine}` : `New service request: ${item.subjectLine}`,
    contact
      ? `${item.fullName} sent a message through the website.`
      : `${item.fullName} requested ${item.subjectLine}.`,
    [
      {
        type: 'heading',
        overline: 'Inbox',
        text: contact ? 'New contact message' : 'New service request',
      },
      { type: 'details', rows },
      { type: 'button', label: 'Open in the inbox', url: itemUrl },
    ],
  );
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
  return email(
    `Your Up Skills Hub ${role} ID: ${account.memberId}`,
    `Welcome to Up Skills Hub! Your ${role} ID and temporary password are inside.`,
    [
      { type: 'heading', overline: 'Welcome', text: 'Your account is ready' },
      { type: 'paragraph', text: `Hello ${account.fullName},` },
      {
        type: 'paragraph',
        text: 'Welcome to Up Skills Hub! Your account is ready. You are enrolled in:',
      },
      { type: 'programs', items: choices },
      {
        type: 'details',
        rows: [
          { label: `Your ${role} ID`, value: account.memberId, mono: true },
          { label: 'Temporary password', value: account.password, mono: true },
        ],
      },
      {
        type: 'paragraph',
        text: 'Log in with your ID and this password. You will be asked to choose your own password straight away.',
      },
      { type: 'button', label: 'Log in', url: loginUrl },
    ],
  );
}

/**
 * FR-ADM-01: a new temporary password set by the Admin (reset password, or
 * resend login details). Old sessions are signed out; the trainee chooses a
 * new password at the next login (FR-AUTH-03).
 */
export function traineeNewPasswordEmail(
  account: { fullName: string; memberId: string; kind: MemberKind; password: string },
  loginUrl: string,
): EmailMessage {
  const role = account.kind === MemberKind.INTERN ? 'Intern' : 'Trainee';
  return email(
    'Your new Up Skills Hub login details',
    `A new temporary password for ${account.memberId}.`,
    [
      { type: 'heading', overline: 'Login details', text: 'Your new temporary password' },
      { type: 'paragraph', text: `Hello ${account.fullName},` },
      {
        type: 'paragraph',
        text: 'Up Skills Hub staff set a new temporary password for your account. Your old password no longer works.',
      },
      {
        type: 'details',
        rows: [
          { label: `Your ${role} ID`, value: account.memberId, mono: true },
          { label: 'Temporary password', value: account.password, mono: true },
        ],
      },
      {
        type: 'paragraph',
        text: 'Log in with your ID and this password, then choose your own password. If you did not ask for this, contact Up Skills Hub.',
      },
      { type: 'button', label: 'Log in', url: loginUrl },
    ],
  );
}

/** FR-ADM-01: tells an existing trainee about programs added from a new registration. */
export function programsAddedEmail(
  fullName: string,
  choices: ChoiceLine[],
  loginUrl: string,
): EmailMessage {
  return email(
    'New programs on your Up Skills Hub account',
    'We added new programs to your account.',
    [
      { type: 'heading', overline: 'Your programs', text: 'New programs on your account' },
      { type: 'paragraph', text: `Hello ${fullName},` },
      { type: 'paragraph', text: 'We added these programs to your Up Skills Hub account:' },
      { type: 'programs', items: choices },
      { type: 'paragraph', text: 'Log in with your usual ID and password to see them.' },
      { type: 'button', label: 'Log in', url: loginUrl },
    ],
  );
}

const rwf = (amount: number) => `${amount.toLocaleString('en-US')} RWF`;

/** M7, FR-PST-03: the posting fee was received; the task waits for approval. */
export function paymentReceivedEmail(
  payment: { reference: string; amountRwf: number; method: string; date: string },
  task: { title: string; budgetRwf: number },
  contactPerson: string,
  receiptUrl: string,
): EmailMessage {
  return email(
    `Payment received: ${task.title}`,
    `We received the ${rwf(payment.amountRwf)} posting fee. Your task is waiting for approval.`,
    [
      { type: 'heading', overline: 'Talent Marketplace', text: 'Payment received' },
      { type: 'paragraph', text: `Hello ${contactPerson},` },
      {
        type: 'status',
        tone: 'success',
        label: 'Paid',
        text: `We received the posting fee for “${task.title}”. Up Skills Hub usually approves tasks within 24 hours, and we'll email you as soon as it is live.`,
      },
      {
        type: 'details',
        rows: [
          { label: 'Task', value: task.title },
          { label: 'Budget', value: rwf(task.budgetRwf) },
          { label: 'Posting fee', value: rwf(payment.amountRwf) },
          { label: 'Method', value: payment.method },
          { label: 'Reference', value: payment.reference, mono: true },
          { label: 'Date', value: payment.date },
        ],
      },
      {
        type: 'note',
        text: 'Simulated payment: no money was charged. Up Skills Hub has no payment provider connected yet.',
      },
      { type: 'button', label: 'View the receipt', url: receiptUrl },
    ],
  );
}

/** AD4, FR-ADM-04: tells staff a paid task is waiting for approval. */
export function newTaskToReviewEmail(
  task: { title: string; budgetRwf: number; employer: string },
  reviewUrl: string,
): EmailMessage {
  return email(`Task to approve: ${task.title}`, `${task.employer} paid to post “${task.title}”.`, [
    { type: 'heading', overline: 'Admin', text: 'New task to approve' },
    {
      type: 'details',
      rows: [
        { label: 'Task', value: task.title },
        { label: 'Employer', value: task.employer },
        { label: 'Budget', value: rwf(task.budgetRwf) },
      ],
    },
    { type: 'button', label: 'Review the task', url: reviewUrl },
  ]);
}

/** FR-ADM-04: the task is live on the marketplace. */
export function taskApprovedEmail(
  task: { title: string; deadline: string },
  contactPerson: string,
  dashboardUrl: string,
): EmailMessage {
  return email(
    `Your task is live: ${task.title}`,
    `“${task.title}” is now open to Up Skills Hub trainees.`,
    [
      { type: 'heading', overline: 'Talent Marketplace', text: 'Your task is live' },
      { type: 'paragraph', text: `Hello ${contactPerson},` },
      {
        type: 'status',
        tone: 'success',
        label: 'Approved',
        text: `“${task.title}” is now open. Trained candidates can apply until ${task.deadline}.`,
      },
      { type: 'button', label: 'Open your dashboard', url: dashboardUrl },
    ],
  );
}

/** FR-PST-04: the task was turned down, with the reason; the fee is refunded (SRD Q3). */
export function taskRejectedEmail(
  task: { title: string; reason: string; message: string; refundRwf: number | null },
  contactPerson: string,
  postUrl: string,
): EmailMessage {
  return email(
    `Your task was not approved: ${task.title}`,
    `“${task.title}” needs changes before it can go live.`,
    [
      { type: 'heading', overline: 'Talent Marketplace', text: 'Your task was not approved' },
      { type: 'paragraph', text: `Hello ${contactPerson},` },
      { type: 'status', tone: 'warning', label: 'Not approved', text: task.reason },
      ...(task.message ? [{ type: 'paragraph' as const, text: task.message }] : []),
      ...(task.refundRwf !== null
        ? [
            {
              type: 'note' as const,
              text: `The ${rwf(task.refundRwf)} posting fee has been refunded to your original payment method (simulated: no money was charged).`,
            },
          ]
        : []),
      { type: 'button', label: 'Post a new task', url: postUrl },
    ],
  );
}

/** FR-JOB-04: a trainee applied to the employer's task. */
export function newApplicationEmail(
  task: { title: string },
  applicant: { name: string; proposedPriceRwf: number | null; deliveryDays: number | null },
  contactPerson: string,
  dashboardUrl: string,
): EmailMessage {
  const rows = [{ label: 'Applicant', value: applicant.name }];
  if (applicant.proposedPriceRwf !== null) {
    rows.push({ label: 'Proposed price', value: rwf(applicant.proposedPriceRwf) });
  }
  if (applicant.deliveryDays !== null) {
    rows.push({ label: 'Delivery time', value: `${applicant.deliveryDays} days` });
  }
  return email(`New application: ${task.title}`, `${applicant.name} applied to “${task.title}”.`, [
    { type: 'heading', overline: 'Talent Marketplace', text: 'New application' },
    { type: 'paragraph', text: `Hello ${contactPerson},` },
    { type: 'paragraph', text: `${applicant.name} applied to “${task.title}”.` },
    { type: 'details', rows },
    { type: 'button', label: 'Review applicants', url: dashboardUrl },
  ]);
}

/** FR-PRF-03: an employer invited the trainee to apply (M2 Hire Now). */
export function taskInviteEmail(
  task: { title: string; budgetRwf: number; deadline: string },
  employerName: string,
  traineeName: string,
  taskUrl: string,
): EmailMessage {
  return email(
    `${employerName} invited you to apply: ${task.title}`,
    `${employerName} saw your profile and invited you to apply.`,
    [
      { type: 'heading', overline: 'Talent Marketplace', text: 'You are invited to apply' },
      { type: 'paragraph', text: `Hello ${traineeName},` },
      {
        type: 'paragraph',
        text: `${employerName} saw your Up Skills Hub profile and invited you to apply to their task.`,
      },
      {
        type: 'details',
        rows: [
          { label: 'Task', value: task.title },
          { label: 'Budget', value: rwf(task.budgetRwf) },
          { label: 'Applications close', value: task.deadline },
        ],
      },
      { type: 'button', label: 'See the task and apply', url: taskUrl },
    ],
  );
}

/** The employer cancelled a task the trainee applied to. */
export function taskCancelledEmail(
  task: { title: string },
  traineeName: string,
  jobsUrl: string,
): EmailMessage {
  return email(`Task cancelled: ${task.title}`, `The employer cancelled “${task.title}”.`, [
    { type: 'heading', overline: 'Talent Marketplace', text: 'Task cancelled' },
    { type: 'paragraph', text: `Hello ${traineeName},` },
    {
      type: 'status',
      tone: 'warning',
      label: 'Cancelled',
      text: `The employer cancelled “${task.title}”, so it no longer takes applications. Thank you for applying.`,
    },
    { type: 'button', label: 'Browse other tasks', url: jobsUrl },
  ]);
}

/** FR-JOB-05: applications closed at the deadline without anyone selected. */
export function taskExpiredEmail(
  task: { title: string; applicants: number },
  contactPerson: string,
  dashboardUrl: string,
): EmailMessage {
  return email(`Applications closed: ${task.title}`, `“${task.title}” reached its deadline.`, [
    { type: 'heading', overline: 'Talent Marketplace', text: 'Applications closed' },
    { type: 'paragraph', text: `Hello ${contactPerson},` },
    {
      type: 'status',
      tone: 'warning',
      label: 'Expired',
      text:
        task.applicants === 1
          ? `“${task.title}” reached its deadline with 1 application and no one selected, so it is now closed.`
          : `“${task.title}” reached its deadline with ${task.applicants} applications and no one selected, so it is now closed.`,
    },
    { type: 'paragraph', text: 'You can post it again with a new deadline from My Jobs.' },
    { type: 'button', label: 'Open My Jobs', url: dashboardUrl },
  ]);
}

/** FR-HIR-01: the employer hired the trainee. */
export function hiredEmail(
  task: { title: string; agreedBudgetRwf: number; due: string },
  employerName: string,
  traineeName: string,
  jobsUrl: string,
): EmailMessage {
  return email(`You're hired: ${task.title}`, `${employerName} hired you for “${task.title}”.`, [
    { type: 'heading', overline: 'Talent Marketplace', text: 'You are hired' },
    { type: 'paragraph', text: `Hello ${traineeName},` },
    {
      type: 'status',
      tone: 'success',
      label: 'Hired',
      text: `${employerName} chose you for “${task.title}”. Congratulations!`,
    },
    {
      type: 'details',
      rows: [
        { label: 'Agreed budget', value: rwf(task.agreedBudgetRwf) },
        { label: 'Due', value: task.due },
      ],
    },
    {
      type: 'paragraph',
      text: `${employerName} pays the budget to you directly when the work is done; Up Skills Hub doesn't hold it. Mark the work as done in My Jobs when you deliver.`,
    },
    { type: 'button', label: 'Open My Jobs', url: jobsUrl },
  ]);
}

/** FR-HIR-01: someone else was hired, so the other applicants are told. */
export function taskFilledEmail(
  task: { title: string },
  traineeName: string,
  jobsUrl: string,
): EmailMessage {
  return email(`Task filled: ${task.title}`, `“${task.title}” has been filled.`, [
    { type: 'heading', overline: 'Talent Marketplace', text: 'Task filled' },
    { type: 'paragraph', text: `Hello ${traineeName},` },
    {
      type: 'paragraph',
      text: `The employer chose another applicant for “${task.title}”. Thank you for applying; keep your profile up to date and try the next one.`,
    },
    { type: 'button', label: 'Browse open tasks', url: jobsUrl },
  ]);
}

/** FR-HIR-04: the hired trainee said the work is done; the employer confirms. */
export function workMarkedDoneEmail(
  task: { title: string },
  traineeName: string,
  contactPerson: string,
  taskUrl: string,
): EmailMessage {
  return email(
    `Work marked done: ${task.title}`,
    `${traineeName} marked “${task.title}” as done.`,
    [
      { type: 'heading', overline: 'Talent Marketplace', text: 'Work marked as done' },
      { type: 'paragraph', text: `Hello ${contactPerson},` },
      {
        type: 'paragraph',
        text: `${traineeName} says the work on “${task.title}” is done. Check what they delivered, then confirm completion and record your payment to them.`,
      },
      { type: 'button', label: 'Open the task', url: taskUrl },
    ],
  );
}

/** FR-HIR-02: messages that stayed unread for a few minutes (at most one email per 15 minutes per thread). */
export function unreadMessagesEmail(
  task: { title: string },
  senderName: string,
  recipientName: string,
  unread: number,
  threadUrl: string,
): EmailMessage {
  const count = unread === 1 ? 'a new message' : `${unread} new messages`;
  return email(`New message about ${task.title}`, `${senderName} sent you ${count}.`, [
    { type: 'heading', overline: 'Talent Marketplace', text: 'You have a new message' },
    { type: 'paragraph', text: `Hello ${recipientName},` },
    {
      type: 'paragraph',
      text: `${senderName} sent you ${count} about “${task.title}”. Reply on Up Skills Hub so both sides stay protected.`,
    },
    { type: 'button', label: 'Read and reply', url: threadUrl },
  ]);
}

/** FR-HIR-04: the employer confirmed completion; the trainee confirms the payment and rates. */
export function taskCompletedEmail(
  task: { title: string },
  employerName: string,
  traineeName: string,
  payment: { amountRwf: number; method: string },
  jobsUrl: string,
): EmailMessage {
  return email(`Task completed: ${task.title}`, `${employerName} confirmed the work is complete.`, [
    { type: 'heading', overline: 'Talent Marketplace', text: 'Task completed' },
    { type: 'paragraph', text: `Hello ${traineeName},` },
    {
      type: 'paragraph',
      text: `${employerName} confirmed “${task.title}” is complete and recorded paying you ${formatRwf(payment.amountRwf)} by ${payment.method}. Once the money arrives, confirm it in My Jobs, then rate ${employerName}. Ratings close after 14 days.`,
    },
    { type: 'button', label: 'Confirm and rate', url: jobsUrl },
  ]);
}

/** FR-HIR-04: the trainee confirmed receiving the employer's direct payment. */
export function paymentConfirmedEmail(
  task: { title: string },
  traineeName: string,
  contactPerson: string,
  paymentsUrl: string,
): EmailMessage {
  return email(
    `Payment confirmed: ${task.title}`,
    `${traineeName} confirmed receiving your payment.`,
    [
      { type: 'heading', overline: 'Talent Marketplace', text: 'Payment confirmed' },
      { type: 'paragraph', text: `Hello ${contactPerson},` },
      {
        type: 'paragraph',
        text: `${traineeName} confirmed receiving your payment for “${task.title}”.`,
      },
      { type: 'button', label: 'See your payments', url: paymentsUrl },
    ],
  );
}

/** FR-HIR-05: someone rated you. */
export function ratedEmail(
  task: { title: string },
  raterName: string,
  recipientName: string,
  stars: number,
  url: string,
): EmailMessage {
  return email(
    `${raterName} rated you`,
    `${raterName} gave you ${stars} of 5 stars for “${task.title}”.`,
    [
      { type: 'heading', overline: 'Talent Marketplace', text: 'You have a new rating' },
      { type: 'paragraph', text: `Hello ${recipientName},` },
      {
        type: 'paragraph',
        text: `${raterName} gave you ${stars} of 5 stars for “${task.title}”.`,
      },
      { type: 'button', label: 'See your rating', url },
    ],
  );
}

/** FR-HIR-05: a few days are left to rate. */
export function ratingReminderEmail(
  task: { title: string },
  recipientName: string,
  otherName: string,
  daysLeft: number,
  url: string,
): EmailMessage {
  return email(
    `${daysLeft} days left to rate ${otherName}`,
    `Share how “${task.title}” went before ratings close.`,
    [
      { type: 'heading', overline: 'Talent Marketplace', text: `Rate ${otherName}` },
      { type: 'paragraph', text: `Hello ${recipientName},` },
      {
        type: 'paragraph',
        text: `You have ${daysLeft} days left to rate ${otherName} for “${task.title}”. Ratings help others choose who to work with.`,
      },
      { type: 'button', label: 'Rate now', url },
    ],
  );
}

/** FR-HIR-07: the other person opened a dispute. */
export function disputeOpenedEmail(
  task: { title: string },
  openerName: string,
  recipientName: string,
  messagesUrl: string,
): EmailMessage {
  return email(
    `Dispute opened: ${task.title}`,
    `${openerName} opened a dispute. Up Skills Hub will review it.`,
    [
      { type: 'heading', overline: 'Talent Marketplace', text: 'A dispute was opened' },
      { type: 'paragraph', text: `Hello ${recipientName},` },
      {
        type: 'paragraph',
        text: `${openerName} opened a dispute about “${task.title}”. Up Skills Hub will read your messages and may contact you. Until it is resolved, completing and rating the task are paused; you can keep messaging each other.`,
      },
      { type: 'button', label: 'Open messages', url: messagesUrl },
    ],
  );
}

const OUTCOME_TEXT: Record<string, string> = {
  EMPLOYER: 'in favour of the employer',
  TRAINEE: 'in favour of the trainee',
  SHARED: 'with a shared outcome',
  WITHDRAWN: 'as withdrawn, and the task continues where it was',
};

/** FR-HIR-07: an admin resolved the dispute; the note goes to both people. */
export function disputeResolvedEmail(
  task: { title: string },
  recipientName: string,
  outcome: string,
  note: string,
  messagesUrl: string,
): EmailMessage {
  return email(
    `Dispute resolved: ${task.title}`,
    `Up Skills Hub resolved the dispute ${OUTCOME_TEXT[outcome] ?? ''}.`,
    [
      { type: 'heading', overline: 'Talent Marketplace', text: 'Dispute resolved' },
      { type: 'paragraph', text: `Hello ${recipientName},` },
      {
        type: 'paragraph',
        text: `Up Skills Hub resolved the dispute about “${task.title}” ${OUTCOME_TEXT[outcome] ?? ''}.`,
      },
      { type: 'paragraph', text: `Note from Up Skills Hub: ${note}` },
      { type: 'button', label: 'Open messages', url: messagesUrl },
    ],
  );
}

/** I2 (FR-INT-01): tells staff an intern submitted a deliverable. */
export function deliverableSubmittedEmail(
  intern: { fullName: string; memberId: string },
  deliverable: { title: string },
  adminUrl: string,
): EmailMessage {
  return email(
    `Deliverable submitted: ${intern.fullName}`,
    `${intern.fullName} submitted “${deliverable.title}”.`,
    [
      { type: 'heading', overline: 'Academic Internship', text: 'New deliverable to review' },
      {
        type: 'details',
        rows: [
          { label: 'Intern', value: `${intern.fullName} (${intern.memberId})` },
          { label: 'Deliverable', value: deliverable.title },
        ],
      },
      { type: 'button', label: 'Review it', url: adminUrl },
    ],
  );
}

/** I2: tells the intern their deliverable was approved, or what to change. */
export function deliverableReviewedEmail(
  fullName: string,
  deliverable: { title: string },
  approved: boolean,
  comment: string | null,
  internshipUrl: string,
): EmailMessage {
  const text = approved
    ? `Your deliverable “${deliverable.title}” was approved.`
    : `Your mentor asked for changes to “${deliverable.title}”.`;
  return email(approved ? 'Deliverable approved' : 'Changes requested on your deliverable', text, [
    {
      type: 'heading',
      overline: 'Academic Internship',
      text: approved ? 'Approved' : 'Changes requested',
    },
    { type: 'paragraph', text: `Hello ${fullName},` },
    {
      type: 'status',
      tone: approved ? 'success' : 'warning',
      label: approved ? 'Approved' : 'Changes requested',
      text,
    },
    ...(comment ? [{ type: 'paragraph' as const, text: `Comment: ${comment}` }] : []),
    { type: 'button', label: 'Open My internship', url: internshipUrl },
  ]);
}

// ── Trainers (SRD 5.2, FR-ADM-14) ────────────────────────────────────────

/** AD11 Invite staff → Trainer: the account and its temporary password. */
export function trainerAccountEmail(
  account: { name: string; password: string; subjects: string[] },
  loginUrl: string,
): EmailMessage {
  return email(
    'Your Up Skills Hub trainer account',
    'Your trainer account is ready. Log in with the temporary password inside.',
    [
      { type: 'heading', overline: 'Staff account', text: 'Your trainer account is ready' },
      { type: 'paragraph', text: `Hello ${account.name},` },
      {
        type: 'paragraph',
        text: 'An Up Skills Hub trainer account was created for this email address. You will see the trainees and interns assigned to you and review their certificate requests.',
      },
      {
        type: 'details',
        rows: [
          { label: 'You teach', value: account.subjects.join(', ') },
          { label: 'Temporary password', value: account.password, mono: true },
        ],
      },
      {
        type: 'paragraph',
        text: 'Log in on the staff login page with this email and password. We will email you a 6-digit code to finish logging in, then ask you to choose your own password.',
      },
      { type: 'button', label: 'Go to staff login', url: loginUrl },
      {
        type: 'note',
        text: 'If you did not expect this email, tell your Up Skills Hub team straight away.',
      },
    ],
  );
}

/** One person in a trainer email: "Aline Uwase (USH-2026-TRA-FD-000500), Frontend Development". */
export interface AssignedPersonLine {
  fullName: string;
  memberId: string;
  program: string;
}

const personLines = (people: AssignedPersonLine[]) => ({
  type: 'details' as const,
  rows: people.slice(0, 20).map((person) => ({
    label: person.program,
    value: `${person.fullName} (${person.memberId})`,
  })),
});

/** FR-TRA-07: to the trainer who now has these people. */
export function trainerAssignedEmail(
  trainerName: string,
  people: AssignedPersonLine[],
  url: string,
): EmailMessage {
  const count = people.length;
  const what =
    count === 1 ? 'A trainee was assigned to you' : `${count} people were assigned to you`;
  return email(`${what} on Up Skills Hub`, 'You will review their certificate requests.', [
    { type: 'heading', overline: 'Trainer', text: what },
    { type: 'paragraph', text: `Hello ${trainerName},` },
    {
      type: 'paragraph',
      text:
        count === 1
          ? 'You are now the trainer of this person and will review their certificate requests:'
          : 'You are now the trainer of these people and will review their certificate requests:',
    },
    personLines(people),
    ...(count > 20
      ? [
          {
            type: 'paragraph' as const,
            text: `And ${count - 20} more. See them all in your trainer area.`,
          },
        ]
      : []),
    { type: 'button', label: 'Open my trainees and interns', url },
  ]);
}

/** FR-TRA-07: to the trainer who no longer has these people. */
export function trainerUnassignedEmail(
  trainerName: string,
  people: AssignedPersonLine[],
): EmailMessage {
  const count = people.length;
  const what =
    count === 1
      ? 'A trainee was moved to another trainer'
      : `${count} people were moved to another trainer`;
  return email(`${what} on Up Skills Hub`, 'They no longer appear in your trainer area.', [
    { type: 'heading', overline: 'Trainer', text: what },
    { type: 'paragraph', text: `Hello ${trainerName},` },
    {
      type: 'paragraph',
      text: 'You are no longer the trainer of the people below, so they no longer appear in your trainer area:',
    },
    personLines(people),
    ...(count > 20 ? [{ type: 'paragraph' as const, text: `And ${count - 20} more.` }] : []),
    {
      type: 'note',
      text: 'If this looks wrong, ask an Up Skills Hub admin.',
    },
  ]);
}

/** FR-TRA-07: to the trainee or intern whose trainer changed. */
export function traineeTrainerChangedEmail(
  fullName: string,
  program: string,
  trainerName: string | null,
): EmailMessage {
  return email(
    trainerName
      ? `Your trainer for ${program} is now ${trainerName}`
      : `Your trainer for ${program} is changing`,
    trainerName
      ? 'They will review your certificate request when you finish.'
      : 'A new trainer will be assigned to you soon.',
    [
      { type: 'heading', overline: 'Your trainer', text: program },
      { type: 'paragraph', text: `Hello ${fullName},` },
      {
        type: 'paragraph',
        text: trainerName
          ? `${trainerName} is now your trainer for ${program}. They will review your certificate request when you finish.`
          : `Your trainer for ${program} has changed. Up Skills Hub will assign you a new trainer soon.`,
      },
      {
        type: 'note',
        text: 'Questions? Reply to this email or contact Up Skills Hub.',
      },
    ],
  );
}

/** Certificates (docs/certificate-generation.md 10.2): issued, corrected, revoked or restored. */
export function certificateIssuedEmail(input: {
  fullName: string;
  number: string;
  programLabel: string;
  issueDate: string;
  dashboardUrl: string;
  verifyUrl: string;
}): EmailMessage {
  return email(
    'Your Up Skills Hub certificate is ready',
    `Certificate ${input.number} for ${input.programLabel}.`,
    [
      { type: 'heading', overline: 'Certificate of completion', text: input.programLabel },
      { type: 'paragraph', text: `Congratulations, ${input.fullName}!` },
      {
        type: 'paragraph',
        text: 'Up Skills Hub has issued your certificate of completion. Anyone you share it with can check it online with its number or QR code.',
      },
      {
        type: 'details',
        rows: [
          { label: 'Certificate ID', value: input.number, mono: true },
          { label: 'Program', value: input.programLabel },
          { label: 'Issue date', value: input.issueDate },
        ],
      },
      { type: 'button', label: 'Go to your dashboard', url: input.dashboardUrl },
      { type: 'note', text: `Verification link: ${input.verifyUrl}` },
    ],
  );
}

export function certificateUpdatedEmail(input: {
  fullName: string;
  number: string;
  programLabel: string;
  restored: boolean;
  dashboardUrl: string;
}): EmailMessage {
  const title = input.restored ? 'Your certificate is valid again' : 'Your certificate was updated';
  return email(title, `Certificate ${input.number} for ${input.programLabel}.`, [
    { type: 'heading', overline: 'Certificate of completion', text: input.programLabel },
    { type: 'paragraph', text: `Hello ${input.fullName},` },
    {
      type: 'paragraph',
      text: input.restored
        ? `Up Skills Hub has restored your certificate ${input.number}. It verifies as valid again.`
        : `Up Skills Hub corrected your certificate ${input.number}. The number stays the same; a new PDF replaces the old one.`,
    },
    { type: 'button', label: 'Go to your dashboard', url: input.dashboardUrl },
    { type: 'note', text: 'Questions? Reply to this email or contact Up Skills Hub.' },
  ]);
}

export function certificateRevokedEmail(input: {
  fullName: string;
  number: string;
  programLabel: string;
  reason: string;
}): EmailMessage {
  return email(
    'Your certificate was revoked',
    `Certificate ${input.number} for ${input.programLabel}.`,
    [
      { type: 'heading', overline: 'Certificate of completion', text: input.programLabel },
      { type: 'paragraph', text: `Hello ${input.fullName},` },
      {
        type: 'status',
        tone: 'warning',
        label: 'Revoked',
        text: `Up Skills Hub revoked your certificate ${input.number}. Anyone who checks it now sees it as revoked.`,
      },
      { type: 'details', rows: [{ label: 'Reason', value: input.reason }] },
      {
        type: 'note',
        text: 'If you think this is a mistake, reply to this email or contact Up Skills Hub.',
      },
    ],
  );
}

/** Certificate requests (docs/certificate-generation.md 10.2). */
const REQUEST_OVERLINE = 'Certificate request';

/** To the trainee or intern: their request arrived and is Pending Review (FR-CRT-07). */
export function certificateRequestReceivedEmail(input: {
  fullName: string;
  programLabel: string;
  url: string;
}): EmailMessage {
  return email('We received your certificate request', `${input.programLabel}: Pending Review.`, [
    { type: 'heading', overline: REQUEST_OVERLINE, text: input.programLabel },
    { type: 'paragraph', text: `Hello ${input.fullName},` },
    {
      type: 'status',
      tone: 'info',
      label: 'Pending Review',
      text: 'Your trainer will review your training or internship completion before the request is sent to the administrator for final approval.',
    },
    { type: 'button', label: 'View your request', url: input.url },
  ]);
}

/** To the trainer (or admins when nobody is assigned): a request to review. */
export function certificateRequestToReviewEmail(input: {
  personName: string;
  memberId: string;
  programLabel: string;
  resubmitted: boolean;
  url: string;
}): EmailMessage {
  const what = input.resubmitted ? 'updated their certificate request' : 'requested a certificate';
  return email(
    `${input.resubmitted ? 'Updated certificate request' : 'Certificate request to review'}: ${input.personName}`,
    `${input.personName} ${what}.`,
    [
      { type: 'heading', overline: REQUEST_OVERLINE, text: 'A request is waiting for you' },
      { type: 'paragraph', text: `${input.personName} ${what}. Check that they completed it.` },
      {
        type: 'details',
        rows: [
          { label: 'Person', value: input.personName },
          { label: 'ID', value: input.memberId, mono: true },
          { label: 'Program', value: input.programLabel },
        ],
      },
      { type: 'button', label: 'Review the request', url: input.url },
    ],
  );
}

/** To the trainee or intern: the trainer approved, the admin gives final approval. */
export function certificateRequestTrainerApprovedEmail(input: {
  fullName: string;
  programLabel: string;
  url: string;
}): EmailMessage {
  return email('Your trainer approved your certificate request', input.programLabel, [
    { type: 'heading', overline: REQUEST_OVERLINE, text: input.programLabel },
    { type: 'paragraph', text: `Hello ${input.fullName},` },
    {
      type: 'status',
      tone: 'success',
      label: 'Pending Approval',
      text: 'Your trainer confirmed your completion. An administrator will now give final approval and issue your certificate.',
    },
    { type: 'button', label: 'View your request', url: input.url },
  ]);
}

/** To admins: a trainer-approved request is ready to issue. */
export function certificateRequestReadyEmail(input: {
  personName: string;
  memberId: string;
  programLabel: string;
  trainerName: string;
  url: string;
}): EmailMessage {
  return email(
    `Certificate ready to issue: ${input.personName}`,
    `${input.trainerName} approved ${input.personName}’s request.`,
    [
      { type: 'heading', overline: REQUEST_OVERLINE, text: 'Ready for final approval' },
      {
        type: 'details',
        rows: [
          { label: 'Person', value: input.personName },
          { label: 'ID', value: input.memberId, mono: true },
          { label: 'Program', value: input.programLabel },
          { label: 'Approved by', value: input.trainerName },
        ],
      },
      { type: 'button', label: 'Open the approval queue', url: input.url },
    ],
  );
}

/** To the trainee or intern: changes requested, or rejected, with the note (FR-CRT-10). */
export function certificateRequestReturnedEmail(input: {
  fullName: string;
  programLabel: string;
  rejected: boolean;
  note: string;
  url: string;
}): EmailMessage {
  return email(
    input.rejected
      ? 'Your certificate request was not approved'
      : 'Changes needed on your certificate request',
    input.programLabel,
    [
      { type: 'heading', overline: REQUEST_OVERLINE, text: input.programLabel },
      { type: 'paragraph', text: `Hello ${input.fullName},` },
      {
        type: 'status',
        tone: 'warning',
        label: input.rejected ? 'Rejected' : 'Changes requested',
        text: input.rejected
          ? 'Your request was not approved. You can send a new request once you have addressed the reason below.'
          : 'Your reviewer asked for changes. Update your request and send it again.',
      },
      { type: 'details', rows: [{ label: input.rejected ? 'Reason' : 'Note', value: input.note }] },
      {
        type: 'button',
        label: input.rejected ? 'View your request' : 'Update your request',
        url: input.url,
      },
    ],
  );
}
