import { TaskStatus } from '@up-skills-hub/shared';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import messages from '../../../../messages/en/my-jobs.json';
import { ToastProvider } from '@/components/ui/toast';
import { MyJobActions } from './my-job-actions';

const actions = vi.hoisted(() => ({ cancelTaskAction: vi.fn() }));
vi.mock('@/app/employer/jobs/actions', () => actions);

const ID = '7f3e2b1a-0000-4000-8000-000000000010';
const job = (overrides: Partial<Parameters<typeof MyJobActions>[0]['job']>) => ({
  id: ID,
  title: 'Build company website',
  status: TaskStatus.OPEN,
  cancel: null,
  ...overrides,
});

const renderActions = (props: Parameters<typeof MyJobActions>[0]['job']) =>
  render(
    <NextIntlClientProvider locale="en" messages={messages} timeZone="Africa/Kigali">
      <ToastProvider closeLabel="Close">
        <MyJobActions job={props} />
      </ToastProvider>
    </NextIntlClientProvider>,
  );

const openMenu = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Actions for Build company website' }));

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });
});

beforeEach(() => vi.clearAllMocks());

describe('MyJobActions (E2)', () => {
  it('offers viewing, paying and editing an unpaid task', () => {
    renderActions(job({ status: TaskStatus.PENDING_PAYMENT, cancel: 'DISCARD' }));
    openMenu();
    expect(screen.getByRole('menuitem', { name: 'Pay posting fee' })).toHaveAttribute(
      'href',
      `/jobs/new/${ID}/pay`,
    );
    expect(screen.getByRole('menuitem', { name: 'Edit task' })).toHaveAttribute(
      'href',
      `/jobs/new/${ID}`,
    );
    // Every task opens its page, even before approval (only its employer sees it then).
    expect(screen.getByRole('menuitem', { name: 'View task' })).toHaveAttribute(
      'href',
      `/jobs/${ID}`,
    );
  });

  it('links a live task to its page and hides Cancel when it cannot be cancelled', () => {
    renderActions(job({ status: TaskStatus.IN_PROGRESS }));
    openMenu();
    expect(screen.getByRole('menuitem', { name: 'View task' })).toHaveAttribute(
      'href',
      `/jobs/${ID}`,
    );
    expect(screen.queryByRole('menuitem', { name: 'Cancel task' })).toBeNull();
  });

  it.each([
    ['DISCARD', /nothing to refund/],
    ['REFUND', /refunded in full \(simulated/],
    ['NO_REFUND', /not refunded/],
  ] as const)('explains what happens to the fee for %s', (cancel, text) => {
    renderActions(job({ cancel }));
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Cancel task' }));
    expect(within(screen.getByRole('dialog')).getByText(text)).toBeInTheDocument();
  });

  it('cancels and confirms the refund in a toast', async () => {
    actions.cancelTaskAction.mockResolvedValue({ ok: true, data: { refunded: true } });
    renderActions(job({ status: TaskStatus.PENDING_APPROVAL, cancel: 'REFUND' }));
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Cancel task' }));
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel task' }),
    );
    await waitFor(() => expect(actions.cancelTaskAction).toHaveBeenCalledWith(ID));
    expect(
      await screen.findByText(
        '“Build company website” is cancelled and the posting fee was refunded.',
      ),
    ).toBeInTheDocument();
  });

  it('shows the API error and keeps the dialog open', async () => {
    actions.cancelTaskAction.mockResolvedValue({
      ok: false,
      message: 'This task can no longer be cancelled.',
    });
    renderActions(job({ cancel: 'NO_REFUND' }));
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Cancel task' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel task' }));
    expect(
      await within(dialog).findByText('This task can no longer be cancelled.'),
    ).toBeInTheDocument();
  });
});
