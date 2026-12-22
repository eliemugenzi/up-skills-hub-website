import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, type Transporter } from 'nodemailer';
import { type Env } from '../../config/env';
import { type EmailMessage } from './templates';

/**
 * Sends transactional email over SMTP (NFR-11): Mailpit in development, the
 * production provider's SMTP relay otherwise. Every send is logged; a failed
 * send is logged and re-thrown so the caller decides whether it matters.
 */
@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);
  private readonly transport: Transporter;
  private readonly from: string;

  constructor(config: ConfigService<Env, true>) {
    const user = config.get('SMTP_USER', { infer: true });
    const pass = config.get('SMTP_PASSWORD', { infer: true });
    this.transport = createTransport({
      host: config.get('SMTP_HOST', { infer: true }),
      port: config.get('SMTP_PORT', { infer: true }),
      secure: config.get('SMTP_SECURE', { infer: true }),
      auth: user ? { user, pass } : undefined,
    });
    this.from = config.get('MAIL_FROM', { infer: true });
  }

  async send(to: string, message: EmailMessage): Promise<void> {
    try {
      await this.transport.sendMail({ from: this.from, to, ...message });
      this.logger.log(`Sent "${message.subject}"`);
    } catch (error) {
      this.logger.error(`Could not send "${message.subject}"`, (error as Error).stack);
      throw error;
    }
  }
}
