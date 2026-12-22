import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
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
const RESEND_TIMEOUT_MS = 10_000;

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
      signal: AbortSignal.timeout(RESEND_TIMEOUT_MS),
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
 * Sends transactional email (NFR-11) through Resend in production and SMTP
 * (Mailpit) elsewhere; MAIL_TRANSPORT overrides the choice. Every send is
 * logged; a failed send is logged and re-thrown so the caller decides whether
 * it matters.
 */
@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);
  private readonly deliver: Deliver;
  private readonly from: string;
  private readonly brand: EmailBrand;

  constructor(config: ConfigService<Env, true>) {
    const transport = config.get('MAIL_TRANSPORT', { infer: true });
    this.deliver =
      transport === MailTransport.RESEND
        ? resend(config.get('RESEND_API_KEY', { infer: true }) ?? '')
        : smtp(config);
    this.from = config.get('MAIL_FROM', { infer: true });
    this.brand = { webOrigin: config.get('WEB_ORIGIN', { infer: true }) };
    this.logger.log(`Sending email through ${transport}`);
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
      this.logger.log(`Sent "${message.subject}"`);
    } catch (error) {
      this.logger.error(`Could not send "${message.subject}"`, (error as Error).stack);
      throw error;
    }
  }
}
