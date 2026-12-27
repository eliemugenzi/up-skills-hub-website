import { ConfigService } from '@nestjs/config';
import { FeePaymentMethod, SimulatedAnswer, TaskStatus } from '@up-skills-hub/shared';
import { isRefundable, maskPhone } from './payments.service';
import { SimulatedProvider } from './simulated.provider';

describe('maskPhone', () => {
  it('keeps the first and last three digits only', () => {
    expect(maskPhone('+250788412905')).toBe('078•••905');
    expect(maskPhone(null)).toBeNull();
  });
});

describe('isRefundable (SRD Q3)', () => {
  it('refunds until the task is live, and after a rejection', () => {
    expect(isRefundable(TaskStatus.PENDING_APPROVAL)).toBe(true);
    expect(isRefundable(TaskStatus.REJECTED)).toBe(true);
    expect(isRefundable(TaskStatus.OPEN)).toBe(false);
    expect(isRefundable(TaskStatus.COMPLETED)).toBe(false);
  });
});

describe('SimulatedProvider', () => {
  const provider = new SimulatedProvider({
    get: () => 'a-secret-that-is-at-least-32-characters-long',
  } as unknown as ConfigService<never, true>);

  it('starts phone prompts for 2 minutes and card checkouts on a page', async () => {
    const momo = await provider.start({ method: FeePaymentMethod.MTN_MOMO });
    expect(momo.checkoutUrl).toBeNull();
    expect(momo.expiresAt.getTime() - Date.now()).toBeLessThanOrEqual(120_000);
    const card = await provider.start({ method: FeePaymentMethod.CARD });
    expect(card.checkoutUrl).toBe(`/pay/simulated/${card.providerRef}`);
  });

  it('signs answers and accepts only genuine, unchanged events', () => {
    const { body, signature } = provider.signAnswer('SIM-1', SimulatedAnswer.APPROVE);
    expect(provider.verifyWebhook(body, signature)).toMatchObject({
      providerRef: 'SIM-1',
      type: 'PAYMENT_SUCCEEDED',
    });
    expect(provider.verifyWebhook(body.replace('SIM-1', 'SIM-2'), signature)).toBeNull();
    expect(provider.verifyWebhook(body, undefined)).toBeNull();
    expect(provider.verifyWebhook(body, 'sha256=00')).toBeNull();
    const declined = provider.signAnswer('SIM-1', SimulatedAnswer.DECLINE);
    expect(provider.verifyWebhook(declined.body, declined.signature)).toMatchObject({
      type: 'PAYMENT_FAILED',
      failure: 'DECLINED',
    });
  });
});
