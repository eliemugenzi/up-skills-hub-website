import { MemberKind, RegistrationStatus } from '@up-skills-hub/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { type ReactElement } from 'react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import messages from '../../../../messages/en/admin-registrations.json';
import { RecordPayment } from './record-payment';
import { RegistrationActions } from './registration-actions';
import { chooseOption } from '@/components/ui/select-test-utils';

const actions = vi.hoisted(() => ({
  recordPaymentAction: vi.fn(),
  confirmRegistrationAction: vi.fn(),
  cancelRegistrationAction: vi.fn(),
  createAccountAction: vi.fn(),
  saveNotesAction: vi.fn(),
}));
vi.mock('@/app/admin/registrations/actions', () => actions);

const renderAdmin = (ui: ReactElement) =>
  render(
    <NextIntlClientProvider locale="en" messages={messages} timeZone="Africa/Kigali">
      {ui}
    </NextIntlClientProvider>,
  );

const registration = {
  id: 'reg-1',
  status: RegistrationStatus.NEW,
  track: MemberKind.TRAINEE,
  fullName: 'Test Applicant',
  email: 'applicant@example.com',
  memberId: null,
  internshipTrack: null,
  nextMemberId: null,
  trainerPlan: [],
};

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

describe('RecordPayment (Ad7)', () => {
  const open = () => {
    renderAdmin(
      <RecordPayment
        registrationId="reg-1"
        title="Test Applicant · Excel"
        buttonLabel="Record 5,000 RWF payment"
        defaultAmount={5000}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Record 5,000 RWF payment' }));
    return screen.getByRole('dialog');
  };

  it('asks for the reference of a mobile money payment before saving', async () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter the payment reference.')).toBeInTheDocument();
    expect(actions.recordPaymentAction).not.toHaveBeenCalled();
  });

  it('records a cash payment without a reference and closes', async () => {
    actions.recordPaymentAction.mockResolvedValue({ ok: true, data: undefined });
    open();
    chooseOption(screen.getByLabelText(/Payment method/), 'Cash');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(actions.recordPaymentAction).toHaveBeenCalledWith(
      'reg-1',
      expect.objectContaining({ amount: 5000, method: 'CASH' }),
    );
  });

  it('shows what the API rejected on the field', async () => {
    actions.recordPaymentAction.mockResolvedValue({
      ok: false,
      message: 'Check the payment.',
      fieldErrors: { amount: 'Enter the amount paid, in RWF.' },
    });
    open();
    fireEvent.change(screen.getByLabelText(/Reference/), { target: { value: 'MP1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter the amount paid, in RWF.')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});

describe('RegistrationActions (Ad7)', () => {
  it('locks account creation until the fee is recorded', () => {
    renderAdmin(<RegistrationActions registration={registration} feeLabel="5,000 RWF" />);
    expect(screen.getByRole('button', { name: 'Create trainee account' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Confirm registration' })).not.toBeInTheDocument();
  });

  it('confirms a paid registration', async () => {
    actions.confirmRegistrationAction.mockResolvedValue({ ok: true, data: undefined });
    renderAdmin(
      <RegistrationActions
        registration={{ ...registration, status: RegistrationStatus.PAYMENT_RECEIVED }}
        feeLabel="5,000 RWF"
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Confirm registration' }));
    await waitFor(() => expect(actions.confirmRegistrationAction).toHaveBeenCalledWith('reg-1'));
  });

  it('shows the next ID, creates the intern account and says where the ID went (FR-ID-01)', async () => {
    actions.createAccountAction.mockResolvedValue({
      ok: true,
      data: { memberId: 'USH-2026-INT-BM-0007', created: true },
    });
    renderAdmin(
      <RegistrationActions
        registration={{
          ...registration,
          status: RegistrationStatus.CONFIRMED,
          track: MemberKind.INTERN,
          internshipTrack: 'BM',
          nextMemberId: 'USH-2026-INT-BM-0007',
        }}
        feeLabel="5,000 RWF"
      />,
    );
    expect(screen.getByText('USH-2026-INT-BM-0007')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Create intern account' }));
    expect(
      await screen.findByText(/USH-2026-INT-BM-0007 was emailed to applicant@example.com/),
    ).toBeInTheDocument();
    expect(actions.createAccountAction).toHaveBeenCalledWith('reg-1', 'BM', []);
  });

  it('asks for the internship area before creating an intern account', async () => {
    renderAdmin(
      <RegistrationActions
        registration={{
          ...registration,
          status: RegistrationStatus.CONFIRMED,
          track: MemberKind.INTERN,
        }}
        feeLabel="5,000 RWF"
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Create intern account' }));
    expect(
      await screen.findByText('Choose the internship area before creating the account.'),
    ).toBeInTheDocument();
    expect(actions.createAccountAction).not.toHaveBeenCalled();
  });

  it('cancels with an optional reason and shows API errors', async () => {
    actions.cancelRegistrationAction.mockResolvedValue({
      ok: false,
      message: 'This registration already has an account.',
    });
    renderAdmin(<RegistrationActions registration={registration} feeLabel="5,000 RWF" />);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel registration' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: ' Duplicate ' } });
    const buttons = screen.getAllByRole('button', { name: 'Cancel registration' });
    fireEvent.click(buttons[buttons.length - 1]!);
    expect(
      await screen.findByText('This registration already has an account.'),
    ).toBeInTheDocument();
    expect(actions.cancelRegistrationAction).toHaveBeenCalledWith('reg-1', { reason: 'Duplicate' });
    expect(dialog).toBeInTheDocument();
  });
});
