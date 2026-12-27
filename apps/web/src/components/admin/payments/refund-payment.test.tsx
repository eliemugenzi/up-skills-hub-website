import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import messages from '../../../../messages/en/admin-payments.json';
import { ToastProvider } from '@/components/ui/toast';
import { RefundPayment } from './refund-payment';

const actions = vi.hoisted(() => ({ refundPaymentAction: vi.fn() }));
vi.mock('@/app/admin/payments/actions', () => actions);

const payment = {
  id: '7f3e2b1a-0000-4000-8000-000000000002',
  reference: 'MP2612270042',
  amount: '3,000 RWF',
  employer: 'Imena Ltd',
  task: 'Build company website',
};

const renderRefund = () =>
  render(
    <NextIntlClientProvider locale="en" messages={messages} timeZone="Africa/Kigali">
      <ToastProvider closeLabel="Close">
        <RefundPayment payment={payment} />
      </ToastProvider>
    </NextIntlClientProvider>,
  );

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });
});

beforeEach(() => vi.clearAllMocks());

describe('RefundPayment (AD6)', () => {
  it('offers Duplicate and Other only, and needs a note for Other', async () => {
    renderRefund();
    fireEvent.click(screen.getByRole('button', { name: 'Refund MP2612270042' }));
    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog)
        .getAllByRole('radio')
        .map((radio) => radio.getAttribute('value')),
    ).toEqual(['DUPLICATE', 'OTHER']);
    fireEvent.click(within(dialog).getByLabelText('Other'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Refund' }));
    expect(await within(dialog).findByText('Say why (at least 5 characters).')).toBeTruthy();
    expect(actions.refundPaymentAction).not.toHaveBeenCalled();
  });

  it('refunds a duplicate and says so', async () => {
    actions.refundPaymentAction.mockResolvedValue({ ok: true, data: {} });
    renderRefund();
    fireEvent.click(screen.getByRole('button', { name: 'Refund MP2612270042' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByLabelText('Duplicate payment'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Refund' }));
    await waitFor(() =>
      expect(actions.refundPaymentAction).toHaveBeenCalledWith(payment.id, {
        reason: 'DUPLICATE',
        note: '',
      }),
    );
    expect(await screen.findByText('MP2612270042 was refunded.')).toBeTruthy();
  });
});
