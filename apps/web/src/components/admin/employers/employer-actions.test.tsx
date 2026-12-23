import { EmployerAccountStatus } from '@up-skills-hub/shared';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { type ReactElement } from 'react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import messages from '../../../../messages/en/admin-employers.json';
import { ToastProvider } from '@/components/ui/toast';
import { EmployerActions, type EmployerActionsTarget } from './employer-actions';

const actions = vi.hoisted(() => ({
  employerAction: vi.fn(),
  rejectEmployerAction: vi.fn(),
}));
vi.mock('@/app/admin/employers/actions', () => actions);

const renderAdmin = (ui: ReactElement) =>
  render(
    <NextIntlClientProvider locale="en" messages={messages} timeZone="Africa/Kigali">
      <ToastProvider closeLabel="Close">{ui}</ToastProvider>
    </NextIntlClientProvider>,
  );

const employer = (status: EmployerAccountStatus): EmployerActionsTarget => ({
  id: '7f3e2b1a-0000-4000-8000-000000000001',
  name: 'Imena Ltd',
  email: 'info@imena.example.com',
  status,
});

// jsdom does not implement the modal methods of <dialog>.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });
});

beforeEach(() => vi.clearAllMocks());

describe('EmployerActions (AD3)', () => {
  it('offers the actions that fit each status', () => {
    const { rerender } = renderAdmin(
      <EmployerActions employer={employer(EmployerAccountStatus.PENDING)} />,
    );
    expect(screen.getByRole('button', { name: 'Approve' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reject' })).toBeTruthy();

    const withStatus = (status: EmployerAccountStatus) =>
      rerender(
        <NextIntlClientProvider locale="en" messages={messages} timeZone="Africa/Kigali">
          <ToastProvider closeLabel="Close">
            <EmployerActions employer={employer(status)} />
          </ToastProvider>
        </NextIntlClientProvider>,
      );
    withStatus(EmployerAccountStatus.APPROVED);
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Resend login details' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Deactivate' })).toBeTruthy();

    withStatus(EmployerAccountStatus.DEACTIVATED);
    expect(screen.getByRole('button', { name: 'Reactivate' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Deactivate' })).toBeNull();
  });

  it('approves after confirming, saying where the login details went', async () => {
    actions.employerAction.mockResolvedValue({ ok: true, data: {} });
    renderAdmin(<EmployerActions employer={employer(EmployerAccountStatus.PENDING)} />);

    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    const dialog = screen.getByRole('dialog', { name: 'Approve Imena Ltd?' });
    expect(within(dialog).getByText(/info@imena\.example\.com/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Approve and send' }));

    await waitFor(() =>
      expect(actions.employerAction).toHaveBeenCalledWith(employer('PENDING').id, 'approve'),
    );
    expect(
      await screen.findByText(
        'Imena Ltd is approved. Login details were emailed to info@imena.example.com.',
      ),
    ).toBeTruthy();
  });

  it('needs a reason to reject, then sends it', async () => {
    actions.rejectEmployerAction.mockResolvedValue({ ok: true, data: {} });
    renderAdmin(<EmployerActions employer={employer(EmployerAccountStatus.PENDING)} />);

    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    const dialog = screen.getByRole('dialog', { name: 'Reject employer request' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reject request' }));
    expect(await within(dialog).findByText(/at least 10 characters/)).toBeTruthy();
    expect(actions.rejectEmployerAction).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByLabelText(/Reason/), {
      target: { value: 'We could not confirm the company TIN.' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reject request' }));
    await waitFor(() =>
      expect(actions.rejectEmployerAction).toHaveBeenCalledWith(employer('PENDING').id, {
        reason: 'We could not confirm the company TIN.',
      }),
    );
    expect(await screen.findByText(/was rejected and the reason emailed/)).toBeTruthy();
  });

  it('shows the API message when an action fails', async () => {
    actions.employerAction.mockResolvedValue({
      ok: false,
      message: 'Only an approved employer can be deactivated.',
    });
    renderAdmin(<EmployerActions employer={employer(EmployerAccountStatus.APPROVED)} />);
    fireEvent.click(screen.getByRole('button', { name: 'Deactivate' }));
    const dialog = screen.getByRole('dialog', { name: 'Deactivate Imena Ltd?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Deactivate' }));
    expect(await screen.findByText('Only an approved employer can be deactivated.')).toBeTruthy();
  });
});
