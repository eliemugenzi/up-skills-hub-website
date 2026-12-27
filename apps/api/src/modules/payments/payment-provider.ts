import { type FeePaymentMethod, type PaymentFailure } from '@up-skills-hub/shared';

/** What a provider tells us happened to a payment, from a verified webhook. */
export interface ProviderEvent {
  /** Unique per event: repeated deliveries carry the same id. */
  eventId: string;
  providerRef: string;
  type: 'PAYMENT_SUCCEEDED' | 'PAYMENT_FAILED';
  failure?: PaymentFailure;
}

export interface StartedPayment {
  providerRef: string;
  /** Card payments go to the provider's checkout page. */
  checkoutUrl: string | null;
  /** When a phone prompt or checkout stops waiting. */
  expiresAt: Date;
}

/**
 * A payment provider (CLAUDE.md: MTN MoMo, Airtel Money, card aggregator).
 * Only SimulatedProvider exists: Up Skills Hub has no provider, even in
 * production (PR 3 decision). A real one implements this interface and is
 * chosen by configuration; nothing else changes.
 */
export interface PaymentProvider {
  readonly name: string;
  start(input: {
    reference: string;
    amountRwf: number;
    method: FeePaymentMethod;
    phone: string | null;
  }): Promise<StartedPayment>;
  /** Sends the money back; resolves once the provider has accepted the refund. */
  refund(input: { providerRef: string; amountRwf: number }): Promise<void>;
  /** Checks a webhook's signature; returns the event, or null if it is not genuine. */
  verifyWebhook(rawBody: string, signature: string | undefined): ProviderEvent | null;
}

export const PAYMENT_PROVIDER = Symbol('PAYMENT_PROVIDER');
