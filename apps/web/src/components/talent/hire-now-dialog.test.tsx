import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import messages from '../../../messages/en/talent.json';
import { HireNowDialog } from './hire-now-dialog';

const actions = vi.hoisted(() => ({ invitableTasksAction: vi.fn(), inviteTraineeAction: vi.fn() }));
vi.mock('@/app/(public)/talent/[slug]/actions', () => actions);

const OPEN = '7f3e2b1a-0000-4000-8000-000000000021';
const INVITED = '7f3e2b1a-0000-4000-8000-000000000022';
const APPLIED = '7f3e2b1a-0000-4000-8000-000000000023';
const task = (id: string, title: string, extra: { invited?: boolean; applied?: boolean } = {}) => ({
  id,
  title,
  budgetRwf: 300_000,
  deadlineOn: '2027-01-15',
  invited: false,
  applied: false,
  ...extra,
});
const TASKS = [
  task(OPEN, 'Company website'),
  task(INVITED, 'Logo refresh', { invited: true }),
  task(APPLIED, 'Sales dashboard', { applied: true }),
];

const renderHire = () =>
  render(
    <NextIntlClientProvider locale="en" messages={messages} timeZone="Africa/Kigali">
      <HireNowDialog slug="aline-uwase" name="Aline" />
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

describe('HireNowDialog (M2)', () => {
  it('lists open tasks and disables ones already invited or applied', async () => {
    actions.invitableTasksAction.mockResolvedValue({ ok: true, data: { tasks: TASKS } });
    renderHire();
    fireEvent.click(screen.getByRole('button', { name: 'Hire Now' }));
    const dialog = screen.getByRole('dialog');
    expect(await within(dialog).findByLabelText(/Company website/)).toBeEnabled();
    expect(within(dialog).getByLabelText(/Logo refresh/)).toBeDisabled();
    expect(within(dialog).getByText(/Already invited/)).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Sales dashboard/)).toBeDisabled();
    expect(
      within(dialog).getByText('300,000 RWF · Applications close 15 Jan 2027'),
    ).toBeInTheDocument();
    expect(actions.invitableTasksAction).toHaveBeenCalledWith('aline-uwase');
    expect(within(dialog).getByRole('button', { name: 'Send invitation' })).toBeDisabled();
  });

  it('sends the invitation and confirms it', async () => {
    actions.invitableTasksAction.mockResolvedValue({ ok: true, data: { tasks: TASKS } });
    actions.inviteTraineeAction.mockResolvedValue({
      ok: true,
      data: { tasks: TASKS.map((item) => (item.id === OPEN ? { ...item, invited: true } : item)) },
    });
    renderHire();
    fireEvent.click(screen.getByRole('button', { name: 'Hire Now' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(await within(dialog).findByLabelText(/Company website/));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Send invitation' }));
    await waitFor(() =>
      expect(actions.inviteTraineeAction).toHaveBeenCalledWith(OPEN, 'aline-uwase'),
    );
    expect(
      await within(dialog).findByText('We emailed Aline a link to “Company website”.'),
    ).toBeInTheDocument();
  });

  it('offers to post a job when there are no open tasks', async () => {
    actions.invitableTasksAction.mockResolvedValue({ ok: true, data: { tasks: [] } });
    renderHire();
    fireEvent.click(screen.getByRole('button', { name: 'Hire Now' }));
    const dialog = screen.getByRole('dialog');
    expect(await within(dialog).findByRole('link', { name: 'Post a job' })).toHaveAttribute(
      'href',
      '/jobs/new',
    );
    expect(within(dialog).queryByRole('button', { name: 'Send invitation' })).toBeNull();
  });

  it('shows an error when the tasks cannot be loaded', async () => {
    actions.invitableTasksAction.mockResolvedValue({ ok: false, message: 'Something went wrong.' });
    renderHire();
    fireEvent.click(screen.getByRole('button', { name: 'Hire Now' }));
    expect(
      await within(screen.getByRole('dialog')).findByText('Something went wrong.'),
    ).toBeInTheDocument();
  });
});
