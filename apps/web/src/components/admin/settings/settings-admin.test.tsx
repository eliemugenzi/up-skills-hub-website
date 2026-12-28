import { AdminUserStatus } from '@up-skills-hub/shared';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { type ReactElement } from 'react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import messages from '../../../../messages/en/admin-settings.json';
import { ToastProvider } from '@/components/ui/toast';
import { AdminUserActions, type AdminUserTarget } from './admin-user-actions';
import { InviteAdmin } from './invite-admin';

const actions = vi.hoisted(() => ({
  adminUserAction: vi.fn(),
  inviteAdminAction: vi.fn(),
  updateAccountAction: vi.fn(),
  changePasswordAction: vi.fn(),
}));
vi.mock('@/app/admin/settings/actions', () => actions);

const renderAdmin = (ui: ReactElement) =>
  render(
    <NextIntlClientProvider locale="en" messages={messages} timeZone="Africa/Kigali">
      <ToastProvider closeLabel="Close">{ui}</ToastProvider>
    </NextIntlClientProvider>,
  );

const admin = (overrides: Partial<AdminUserTarget> = {}): AdminUserTarget => ({
  id: '7f3e2b1a-0000-4000-8000-000000000001',
  name: 'Eric Nshimiyimana',
  email: 'eric@example.com',
  status: AdminUserStatus.ACTIVE,
  isYou: false,
  ...overrides,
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

describe('AdminUserActions (AD11)', () => {
  it('offers nothing on your own row', () => {
    renderAdmin(<AdminUserActions user={admin({ isYou: true })} />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('Change your own details in My account.')).toBeTruthy();
  });

  it('offers reactivate only, for a deactivated admin', () => {
    renderAdmin(<AdminUserActions user={admin({ status: AdminUserStatus.DEACTIVATED })} />);
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Reactivate',
    ]);
  });

  it('confirms before deactivating, then reports the result', async () => {
    actions.adminUserAction.mockResolvedValue({ ok: true, data: {} });
    renderAdmin(<AdminUserActions user={admin()} />);
    fireEvent.click(screen.getByRole('button', { name: 'More actions for Eric Nshimiyimana' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Deactivate' }));
    expect(actions.adminUserAction).not.toHaveBeenCalled();
    const dialog = screen.getByRole('dialog', { name: 'Deactivate Eric Nshimiyimana?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Deactivate' }));
    await waitFor(() =>
      expect(actions.adminUserAction).toHaveBeenCalledWith(admin().id, 'deactivate'),
    );
    expect(
      await screen.findByText('Eric Nshimiyimana was deactivated and signed out everywhere.'),
    ).toBeTruthy();
  });
});

describe('InviteAdmin (AD11)', () => {
  it('checks the fields before sending, then shows the API error', async () => {
    actions.inviteAdminAction.mockResolvedValue({
      ok: false,
      message: 'An admin with this email already exists.',
    });
    renderAdmin(<InviteAdmin />);
    fireEvent.click(screen.getByRole('button', { name: 'Invite admin' }));
    const dialog = screen.getByRole('dialog', { name: 'Invite admin' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Send invitation' }));
    expect(await within(dialog).findByText('Enter their full name.')).toBeTruthy();
    expect(actions.inviteAdminAction).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByLabelText(/Full name/), {
      target: { value: 'Grace Mukamana' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Email/), {
      target: { value: 'grace@example.com' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Send invitation' }));
    expect(
      await within(dialog).findByText('An admin with this email already exists.'),
    ).toBeTruthy();
    expect(actions.inviteAdminAction).toHaveBeenCalledWith({
      name: 'Grace Mukamana',
      email: 'grace@example.com',
    });
  });
});
