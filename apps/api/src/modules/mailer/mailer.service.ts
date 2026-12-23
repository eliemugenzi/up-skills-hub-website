import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { maskEmail } from '@up-skills-hub/shared';
import { createTransport } from 'nodemailer';
import { type Env, MailTransport } from '../../config/env';
import { type EmailBrand, type EmailMessage, renderHtml } from './email-layout';

/** One way of handing an email to the outside world. */
type Deliver = (mail: {
  from: string;
  to: string;
  subject: string;
  text: string;
  html: string;
}) => Promise<void>;

export const RESEND_ENDPOINT = 'https://api.resend.com/emails';
const PROVIDER_TIMEOUT_MS = 10_000;

/**
 * Resend's HTTPS API. Used in production because Railway blocks outgoing SMTP
 * on its lower plans, and HTTPS is never blocked.
 */
function resend(apiKey: string): Deliver {
  return async (mail) => {
    const response = await fetch(RESEND_ENDPOINT, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: mail.from,
        to: [mail.to],
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
      }),
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    });
    if (!response.ok) {
      // Resend answers { statusCode, name, message }; never include the key.
      const body = (await response.json().catch(() => ({}))) as { message?: string };
      throw new Error(
        `Resend refused the email (${response.status}): ${body.message ?? 'no reason given'}`,
      );
    }
  };
}

export const BREVO_ENDPOINT = 'https://api.brevo.com/v3/smtp/email';

/** Splits `Up Skills Hub <hello@example.com>` into a name and an address. */
export function parseMailbox(value: string): { name?: string; email: string } {
  const match = /^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/.exec(value);
  if (!match) return { email: value.trim() };
  const name = (match[1] ?? '').trim();
  const email = (match[2] ?? '').trim();
  return name ? { name, email } : { email };
}

/**
 * Brevo's HTTPS API: delivers to any recipient on the free plan without a
 * domain of our own (Brevo swaps a Gmail sender for one of its addresses).
 * The sender address in MAIL_FROM must be a sender confirmed in Brevo.
 */
function brevo(apiKey: string): Deliver {
  return async (mail) => {
    const response = await fetch(BREVO_ENDPOINT, {
      method: 'POST',
      headers: {
        'api-key': apiKey,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sender: parseMailbox(mail.from),
        to: [{ email: mail.to }],
        subject: mail.subject,
        textContent: mail.text,
        htmlContent: mail.html,
      }),
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    });
    if (!response.ok) {
      // Brevo answers { code, message }; never include the key.
      const body = (await response.json().catch(() => ({}))) as { message?: string };
      throw new Error(
        `Brevo refused the email (${response.status}): ${body.message ?? 'no reason given'}`,
      );
    }
  };
}

/** SMTP: Mailpit in development and tests, or any SMTP relay. */
function smtp(config: ConfigService<Env, true>): Deliver {
  const user = config.get('SMTP_USER', { infer: true });
  const pass = config.get('SMTP_PASSWORD', { infer: true });
  const transport = createTransport({
    host: config.get('SMTP_HOST', { infer: true }),
    port: config.get('SMTP_PORT', { infer: true }),
    secure: config.get('SMTP_SECURE', { infer: true }),
    auth: user ? { user, pass } : undefined,
  });
  return async (mail) => {
    await transport.sendMail(mail);
  };
}

/**
 * MAIL_TRANSPORT=LOG: sends nothing and writes the email's text version to the
 * log, so staff can pass on a temporary password or link by hand while no
 * provider can deliver. The recipient is masked; the text still holds what
 * the email would have said, passwords included.
 */
function log(logger: Logger): Deliver {
  return async (mail) => {
    logger.warn(
      [
        `NOT SENT (MAIL_TRANSPORT=LOG) to ${maskEmail(mail.to)}: "${mail.subject}"`,
        mail.text,
        '--- end of email ---',
      ].join('\n'),
    );
  };
}

function deliveryFor(
  transport: MailTransport,
  config: ConfigService<Env, true>,
  logger: Logger,
): Deliver {
  switch (transport) {
    case MailTransport.RESEND:
      return resend(config.get('RESEND_API_KEY', { infer: true }) ?? '');
    case MailTransport.BREVO:
      return brevo(config.get('BREVO_API_KEY', { infer: true }) ?? '');
    case MailTransport.LOG:
      return log(logger);
    default:
      return smtp(config);
  }
}

/**
 * Sends transactional email (NFR-11) through Resend in production and SMTP
 * (Mailpit) elsewhere; MAIL_TRANSPORT overrides the choice (BREVO, or LOG:
 * see above). Every send is
 * logged; a failed send is logged and re-thrown so the caller decides whether
 * it matters.
 */
@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);
  private readonly deliver: Deliver;
  private readonly from: string;
  private readonly brand: EmailBrand;
  private readonly transport: MailTransport;

  constructor(config: ConfigService<Env, true>) {
    const transport = config.get('MAIL_TRANSPORT', { infer: true });
    this.transport = transport;
    this.deliver = deliveryFor(transport, config, this.logger);
    this.from = config.get('MAIL_FROM', { infer: true });
    this.brand = { webOrigin: config.get('WEB_ORIGIN', { infer: true }) };
    if (transport === MailTransport.LOG) {
      this.logger.warn(
        'MAIL_TRANSPORT=LOG: no email is sent; each one is written to this log instead, ' +
          'passwords and links included. Switch to BREVO, RESEND or SMTP as soon as email works.',
      );
    } else {
      this.logger.log(`Sending email through ${transport}`);
    }
  }

  async send(to: string, message: EmailMessage): Promise<void> {
    try {
      await this.deliver({
        from: this.from,
        to,
        subject: message.subject,
        text: message.text,
        html: renderHtml(message, this.brand),
      });
      if (this.transport !== MailTransport.LOG) this.logger.log(`Sent "${message.subject}"`);
    } catch (error) {
      this.logger.error(`Could not send "${message.subject}"`, (error as Error).stack);
      throw error;
    }
  }
}
