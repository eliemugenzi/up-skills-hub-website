import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import messages from '../../../../messages/en/admin-tasks.json';
import { ToastProvider } from '@/components/ui/toast';
import { TaskReviewActions } from './task-review-actions';

const actions = vi.hoisted(() => ({ approveTaskAction: vi.fn(), rejectTaskAction: vi.fn() }));
vi.mock('@/app/admin/tasks/actions', () => actions);

const task = {
  id: '7f3e2b1a-0000-4000-8000-000000000001',
  title: 'Build company website',
  feeRwf: 3000,
};

const renderActions = () =>
  render(
    <NextIntlClientProvider locale="en" messages={messages} timeZone="Africa/Kigali">
      <ToastProvider closeLabel="Close">
        <TaskReviewActions task={task} />
      </ToastProvider>
    </NextIntlClientProvider>,
  );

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

const openDialog = () => screen.getByRole('dialog');

describe('TaskReviewActions (AD4)', () => {
  it('approves after confirming', async () => {
    actions.approveTaskAction.mockResolvedValue({ ok: true, data: {} });
    renderActions();
    fireEvent.click(screen.getByRole('button', { name: 'Approve and publish' }));
    fireEvent.click(within(openDialog()).getByRole('button', { name: 'Approve and publish' }));
    await waitFor(() => expect(actions.approveTaskAction).toHaveBeenCalledWith(task.id));
    expect(
      await screen.findByText('“Build company website” is live. The employer has been emailed.'),
    ).toBeTruthy();
  });

  it('needs a reason, and a message for Other, before rejecting', async () => {
    renderActions();
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    const dialog = openDialog();
    expect(
      within(dialog).getByText(/3,000 RWF posting fee will be refunded automatically/),
    ).toBeTruthy();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Reject and refund' }));
    expect(await within(dialog).findByText('Choose a reason.')).toBeTruthy();

    fireEvent.click(within(dialog).getByLabelText('Other'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reject and refund' }));
    expect(
      await within(dialog).findByText('Tell the employer what to change (at least 10 characters).'),
    ).toBeTruthy();
    expect(actions.rejectTaskAction).not.toHaveBeenCalled();
  });

  it('sends the reason and message, then confirms the refund', async () => {
    actions.rejectTaskAction.mockResolvedValue({ ok: true, data: {} });
    renderActions();
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    const dialog = openDialog();
    fireEvent.click(within(dialog).getByLabelText('The description is unclear'));
    fireEvent.change(within(dialog).getByLabelText(/Message to the employer/), {
      target: { value: 'Please list the five pages.' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reject and refund' }));
    await waitFor(() =>
      expect(actions.rejectTaskAction).toHaveBeenCalledWith(task.id, {
        reason: 'UNCLEAR_DESCRIPTION',
        message: 'Please list the five pages.',
      }),
    );
    expect(
      await screen.findByText('“Build company website” was rejected and its fee refunded.'),
    ).toBeTruthy();
  });

  it('shows the API error in the dialog', async () => {
    actions.rejectTaskAction.mockResolvedValue({
      ok: false,
      message: 'Task cannot become REJECTED.',
    });
    renderActions();
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    const dialog = openDialog();
    fireEvent.click(within(dialog).getByLabelText('The budget is too low for the work'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reject and refund' }));
    expect(await within(dialog).findByText('Task cannot become REJECTED.')).toBeTruthy();
  });
});
