import { fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { vi } from 'vitest';
import common from '../../../messages/en/common.json';
import trainerRequests from '../../../messages/en/trainer-requests.json';
import { ReturnDialog } from './decision-panel';

vi.mock('@/app/trainer/actions', () => ({ trainerDecisionAction: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

function renderDialog(decision: 'REQUEST_CHANGES' | 'REJECT') {
  const onConfirm = vi.fn();
  render(
    <NextIntlClientProvider locale="en" messages={{ ...common, ...trainerRequests }}>
      <ReturnDialog
        decision={decision}
        personName="Aline"
        pending={false}
        message={null}
        onClose={vi.fn()}
        onConfirm={onConfirm}
      />
    </NextIntlClientProvider>,
  );
  return onConfirm;
}

// jsdom does not implement the modal methods of <dialog>.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });
});

describe('ReturnDialog (FR-CRT-12)', () => {
  it('needs a note before sending a request back, then sends it trimmed', () => {
    const onConfirm = renderDialog('REQUEST_CHANGES');
    expect(screen.getByText(/Tell Aline what to change/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Send back' }));
    expect(screen.getByText('Write a note so they know what to change.')).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/^Note/), {
      target: { value: '  Add the live link.  ' },
    });
    expect(screen.queryByText('Write a note so they know what to change.')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Send back' }));
    expect(onConfirm).toHaveBeenCalledWith('Add the live link.');
  });

  it('asks for a reason to reject', () => {
    const onConfirm = renderDialog('REJECT');
    fireEvent.click(screen.getByRole('button', { name: 'Reject request' }));
    expect(screen.getByText('Write the reason so they know why.')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Reason/)).toHaveAttribute('aria-invalid', 'true');
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
