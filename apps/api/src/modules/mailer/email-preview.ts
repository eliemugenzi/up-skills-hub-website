import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ConfigService } from '@nestjs/config';
import { MemberKind } from '@up-skills-hub/shared';
import { type Env, validateEnv } from '../../config/env';
import { type ChoiceLine, type EmailMessage, renderHtml } from './email-layout';
import { MailerService } from './mailer.service';
import {
  adminAccountEmail,
  adminNewPasswordEmail,
  newInboxMessageEmail,
  adminCodeEmail,
  employerApprovedEmail,
  employerNewPasswordEmail,
  employerRejectedEmail,
  employerRequestReceivedEmail,
  newRegistrationEmail,
  passwordResetEmail,
  programsAddedEmail,
  registrationReceivedEmail,
  traineeAccountEmail,
  traineeNewPasswordEmail,
  certificateRequestReadyEmail,
  certificateRequestReceivedEmail,
  certificateRequestReturnedEmail,
  certificateRequestToReviewEmail,
  certificateRequestTrainerApprovedEmail,
} from './templates';

/**
 * Every email with sample data, to review the design:
 *
 *   pnpm --filter api email:preview              sends them all to Mailpit (http://localhost:8025)
 *   pnpm --filter api email:preview --out <dir>  also writes one HTML file per email
 *
 * Always sends over SMTP to the local Mailpit, never through Resend.
 */
const envFile = resolve(__dirname, '..', '..', '..', '.env');
try {
  process.loadEnvFile(envFile);
} catch {
  // No .env: the defaults below are enough for Mailpit.
}

function samples(web: string): Record<string, EmailMessage> {
  const programs: ChoiceLine[] = [
    { name: 'Frontend Development', mode: 'ONSITE', fee: 70000, paymentFrequency: 'MONTHLY' },
    { name: 'AI for Business', mode: 'ONLINE', fee: 60000, paymentFrequency: 'MONTHLY' },
    { name: 'English Exam Preparation', mode: 'ONLINE', fee: 70000, paymentFrequency: 'ONCE' },
  ];
  const request = {
    programLabel: 'Training Program / Web Design',
    url: `${web}/trainee/certificates?tab=requests`,
  };
  return {
    'certificate-request-received': certificateRequestReceivedEmail({
      fullName: 'Aline Uwase',
      ...request,
    }),
    'certificate-request-to-review': certificateRequestToReviewEmail({
      personName: 'Aline Uwase',
      memberId: 'USH-2026-TRA-WD-000542',
      resubmitted: false,
      ...request,
    }),
    'certificate-request-trainer-approved': certificateRequestTrainerApprovedEmail({
      fullName: 'Aline Uwase',
      ...request,
    }),
    'certificate-request-ready': certificateRequestReadyEmail({
      personName: 'Aline Uwase',
      memberId: 'USH-2026-TRA-WD-000542',
      trainerName: 'Jean Claude Niyonzima',
      ...request,
    }),
    'certificate-request-changes': certificateRequestReturnedEmail({
      fullName: 'Aline Uwase',
      rejected: false,
      note: 'Please add the live link to your final project.',
      ...request,
    }),
    'password-reset': passwordResetEmail('Aline Uwase', `${web}/reset-password?token=sample`),
    'admin-account': adminAccountEmail('Kq7-mX2p-9Lw', `${web}/admin/login`, 'Grace Mukamana'),
    'inbox-contact': newInboxMessageEmail(
      {
        kind: 'CONTACT',
        fullName: 'Jean Bosco Habimana',
        email: 'jb.habimana@example.com',
        phone: '+250 788 309 412',
        subjectLine: 'Weekend classes for Power BI?',
        organisation: null,
      },
      `${web}/admin/inbox?id=sample`,
    ),
    'inbox-service-request': newInboxMessageEmail(
      {
        kind: 'SERVICE_REQUEST',
        fullName: 'Claire Uwera',
        email: 'claire@inzozicafe.example.com',
        phone: '+250 788 745 120',
        subjectLine: 'Website & App Creation',
        organisation: 'Inzozi Café',
      },
      `${web}/admin/inbox/service-requests?id=sample`,
    ),
    'admin-new-password': adminNewPasswordEmail(
      { name: 'Grace Mukamana', email: 'grace@upskillshub.rw', password: 'Rt4-nB8q-2Zs' },
      `${web}/admin/login`,
    ),
    'admin-code': adminCodeEmail('482913'),
    'employer-request': employerRequestReceivedEmail('Eric Mugisha', 'Kigali Digital Ltd'),
    'employer-approved': employerApprovedEmail(
      {
        contactPerson: 'Eric Mugisha',
        company: 'Kigali Digital Ltd',
        email: 'eric@kigalidigital.rw',
        password: 'Kq7-mX2p-9Lw',
      },
      `${web}/login?as=employer`,
    ),
    'employer-rejected': employerRejectedEmail(
      'Eric Mugisha',
      'Kigali Digital Ltd',
      'We could not confirm the company TIN. Send a new request with the TIN on your RDB certificate.',
      `${web}/contact`,
    ),
    'employer-new-password': employerNewPasswordEmail(
      { contactPerson: 'Eric Mugisha', email: 'eric@kigalidigital.rw', password: 'Kq7-mX2p-9Lw' },
      `${web}/login?as=employer`,
    ),
    'registration-received': registrationReceivedEmail('Aline Uwase', programs),
    'new-registration': newRegistrationEmail(
      {
        fullName: 'Aline Uwase',
        email: 'aline@example.com',
        phone: '+250 788 000 123',
        academicInternship: false,
      },
      programs,
      `${web}/admin`,
    ),
    'trainee-account': traineeAccountEmail(
      {
        fullName: 'Aline Uwase',
        memberId: 'USH-2026-TRA-FD-000542',
        kind: MemberKind.TRAINEE,
        password: 'Tq4-nB8r-2Zs',
      },
      programs.slice(0, 2),
      `${web}/login`,
    ),
    'programs-added': programsAddedEmail('Aline Uwase', programs.slice(2), `${web}/login`),
    'trainee-new-password': traineeNewPasswordEmail(
      {
        fullName: 'Aline Uwase',
        memberId: 'USH-2026-TRA-FD-000542',
        kind: MemberKind.TRAINEE,
        password: 'Hx7-pW3k-9Lm',
      },
      `${web}/login`,
    ),
  };
}

async function main(): Promise<void> {
  const env = validateEnv({
    WEB_ORIGIN: 'http://localhost:3000',
    DATABASE_URL: 'postgres://unused@localhost/unused',
    JWT_ACCESS_SECRET: 'preview-only-secret-that-is-at-least-32-characters',
    ...process.env,
    NODE_ENV: 'development',
    MAIL_TRANSPORT: 'SMTP',
  });
  const mailer = new MailerService(new ConfigService<Env, true>(env));
  const outIndex = process.argv.indexOf('--out');
  const outDir = outIndex > -1 ? process.argv[outIndex + 1] : undefined;
  if (outDir) mkdirSync(outDir, { recursive: true });

  for (const [name, message] of Object.entries(samples(env.WEB_ORIGIN))) {
    await mailer.send('preview@example.com', message);
    if (outDir) {
      writeFileSync(
        join(outDir, `${name}.html`),
        renderHtml(message, { webOrigin: env.WEB_ORIGIN }),
      );
    }
  }
  console.warn(
    `Sent ${Object.keys(samples(env.WEB_ORIGIN)).length} emails to Mailpit (http://localhost:8025)` +
      (outDir ? ` and wrote them to ${outDir}.` : '.'),
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
