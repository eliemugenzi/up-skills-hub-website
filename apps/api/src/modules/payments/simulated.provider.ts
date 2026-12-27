import { createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  FeePaymentMethod,
  PAYMENT_PROMPT_SECONDS,
  PaymentFailure,
  SimulatedAnswer,
} from '@up-skills-hub/shared';
import { type Env } from '../../config/env';
import { type PaymentProvider, type ProviderEvent, type StartedPayment } from './payment-provider';

/** A card checkout page waits longer than a phone prompt. */
const CHECKOUT_SECONDS = 10 * 60;

/**
 * Stands in for MTN MoMo, Airtel Money and the card aggregator, in every
 * environment (no money moves). It behaves like a real provider: payments
 * get its own reference, and outcomes arrive as HMAC-signed webhook events
 * that PaymentsService verifies and applies once. The "phone prompt" and
 * "checkout page" are the employer's Approve / Decline answer on M6; they
 * never ask for a PIN or card number.
 */
@Injectable()
export class SimulatedProvider implements PaymentProvider {
  readonly name = 'SIMULATED';
  private readonly secret: Buffer;

  constructor(config: ConfigService<Env, true>) {
    const configured = config.get('SIMULATED_PAYMENTS_SECRET', { infer: true });
    // Without a configured secret only events signed by this process verify.
    this.secret = configured ? Buffer.from(configured) : randomBytes(32);
  }

  start(input: { method: FeePaymentMethod }): Promise<StartedPayment> {
    const providerRef = `SIM-${randomUUID()}`;
    const card = input.method === FeePaymentMethod.CARD;
    const seconds = card ? CHECKOUT_SECONDS : PAYMENT_PROMPT_SECONDS;
    return Promise.resolve({
      providerRef,
      checkoutUrl: card ? `/pay/simulated/${providerRef}` : null,
      expiresAt: new Date(Date.now() + seconds * 1000),
    });
  }

  refund(): Promise<void> {
    return Promise.resolve();
  }

  /** The event the provider would send for an answer, with its signature header. */
  signAnswer(providerRef: string, answer: SimulatedAnswer): { body: string; signature: string } {
    const event: ProviderEvent =
      answer === SimulatedAnswer.APPROVE
        ? { eventId: randomUUID(), providerRef, type: 'PAYMENT_SUCCEEDED' }
        : {
            eventId: randomUUID(),
            providerRef,
            type: 'PAYMENT_FAILED',
            failure: PaymentFailure.DECLINED,
          };
    const body = JSON.stringify(event);
    return { body, signature: this.sign(body) };
  }

  verifyWebhook(rawBody: string, signature: string | undefined): ProviderEvent | null {
    if (!signature) return null;
    const expected = Buffer.from(this.sign(rawBody));
    const given = Buffer.from(signature);
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
    try {
      const event = JSON.parse(rawBody) as Partial<ProviderEvent>;
      if (
        typeof event.eventId !== 'string' ||
        typeof event.providerRef !== 'string' ||
        (event.type !== 'PAYMENT_SUCCEEDED' && event.type !== 'PAYMENT_FAILED')
      ) {
        return null;
      }
      return event as ProviderEvent;
    } catch {
      return null;
    }
  }

  private sign(body: string): string {
    return `sha256=${createHmac('sha256', this.secret).update(body).digest('hex')}`;
  }
}
