import { type Payment } from '@up-skills-hub/shared';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import messages from '../../../messages/en/post-job.json';
import { formatCountdown, PaymentPrompt, POLL_MS, secondsLeft } from './payment-prompt';

const actions = vi.hoisted(() => ({
  paymentStatusAction: vi.fn(),
  simulatePaymentAction: vi.fn(),
  cancelPaymentAction: vi.fn(),
}));
vi.mock('@/app/(public)/jobs/new/actions', () => actions);

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });
});

const NOW = new Date('2026-12-27T09:00:00Z').getTime();
const payment = (overrides: Partial<Payment> = {}): Payment => ({
  id: '00000000-0000-4000-8000-000000000001',
  reference: 'MP2612270042',
  amountRwf: 3_000,
  method: 'MTN_MOMO',
  phone: '078•••905',
  status: 'PENDING',
  failure: null,
  simulated: true,
  createdAt: new Date(NOW).toISOString(),
  expiresAt: new Date(NOW + 120_000).toISOString(),
  paidAt: null,
  refundedAt: null,
  ...overrides,
});

const renderPrompt = (onSettled = vi.fn()) => {
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <PaymentPrompt payment={payment()} methodLabel="MTN MoMo" onSettled={onSettled} />
    </NextIntlClientProvider>,
  );
  return onSettled;
};

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: false });
  vi.setSystemTime(NOW);
  vi.clearAllMocks();
  actions.paymentStatusAction.mockResolvedValue({ ok: true, data: { payment: payment() } });
});
afterEach(() => vi.useRealTimers());

describe('countdown helpers', () => {
  it('counts whole seconds down to 0:00', () => {
    expect(formatCountdown(secondsLeft(payment().expiresAt, NOW))).toBe('2:00');
    expect(formatCountdown(secondsLeft(payment().expiresAt, NOW + 111_500))).toBe('0:09');
    expect(secondsLeft(payment().expiresAt, NOW + 200_000)).toBe(0);
    expect(secondsLeft(null)).toBe(0);
  });
});

describe('PaymentPrompt (M6, simulated)', () => {
  it('counts down, polls the payment and never asks for a PIN', async () => {
    renderPrompt();
    expect(screen.getByRole('dialog', { name: 'Approve the 3,000 RWF payment' })).toBeVisible();
    expect(screen.getByText('2:00 remaining')).toBeInTheDocument();
    expect(screen.queryByLabelText(/PIN/i)).not.toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(POLL_MS);
    });
    expect(screen.getByText('1:57 remaining')).toBeInTheDocument();
    expect(actions.paymentStatusAction).toHaveBeenCalledWith(payment().id);
  });

  it('approves the payment and reports it paid', async () => {
    const paid = payment({ status: 'PAID', expiresAt: null });
    actions.simulatePaymentAction.mockResolvedValue({ ok: true, data: { payment: paid } });
    const onSettled = renderPrompt();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Approve payment' }));
    });
    expect(actions.simulatePaymentAction).toHaveBeenCalledWith(payment().id, 'APPROVE');
    expect(onSettled).toHaveBeenCalledWith(paid);
  });

  it('declines the payment and reports why it failed', async () => {
    const declined = payment({ status: 'FAILED', failure: 'DECLINED' });
    actions.simulatePaymentAction.mockResolvedValue({ ok: true, data: { payment: declined } });
    const onSettled = renderPrompt();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Decline' }));
    });
    expect(actions.simulatePaymentAction).toHaveBeenCalledWith(payment().id, 'DECLINE');
    expect(onSettled).toHaveBeenCalledWith(declined);
  });

  it('reports a timeout found by polling', async () => {
    const timedOut = payment({ status: 'FAILED', failure: 'TIMED_OUT' });
    const onSettled = renderPrompt();
    actions.paymentStatusAction.mockResolvedValue({ ok: true, data: { payment: timedOut } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(120_000);
    });
    expect(onSettled).toHaveBeenCalledTimes(1);
    expect(onSettled).toHaveBeenCalledWith(timedOut);
  });
});
