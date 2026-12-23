import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { type ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import messages from '../../../../messages/en/admin-inbox.json';
import { ToastProvider } from '@/components/ui/toast';
import { phoneLinks } from './inbox-format';
import { InboxNotes } from './inbox-notes';
import { InboxStatusControl } from './inbox-status';

const actions = vi.hoisted(() => ({
  setInboxStatusAction: vi.fn(),
  addInboxNoteAction: vi.fn(),
}));
vi.mock('@/app/admin/inbox/actions', () => actions);

const ID = '7f3e2b1a-0000-4000-8000-000000000001';
const renderAdmin = (ui: ReactElement) =>
  render(
    <NextIntlClientProvider locale="en" messages={messages} timeZone="Africa/Kigali">
      <ToastProvider closeLabel="Close">{ui}</ToastProvider>
    </NextIntlClientProvider>,
  );

beforeEach(() => vi.clearAllMocks());

describe('InboxStatusControl (AD10)', () => {
  it('shows the status and offers the next steps as actions', () => {
    const { unmount } = renderAdmin(<InboxStatusControl id={ID} status="NEW" />);
    expect(screen.getByText('New')).toBeTruthy();
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Mark in progress',
      'Close',
    ]);
    expect(screen.queryByRole('radio')).toBeNull();
    unmount();
    renderAdmin(<InboxStatusControl id={ID} status="CLOSED" />);
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['Reopen']);
  });

  it('saves the change and confirms it', async () => {
    actions.setInboxStatusAction.mockResolvedValue({ ok: true, data: {} });
    renderAdmin(<InboxStatusControl id={ID} status="IN_PROGRESS" />);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() =>
      expect(actions.setInboxStatusAction).toHaveBeenCalledWith(ID, { status: 'CLOSED' }),
    );
    expect(await screen.findByText('Marked as Closed.')).toBeTruthy();
  });

  it('reports a failed change', async () => {
    actions.setInboxStatusAction.mockResolvedValue({ ok: false, message: 'Try again.' });
    renderAdmin(<InboxStatusControl id={ID} status="CLOSED" />);
    fireEvent.click(screen.getByRole('button', { name: 'Reopen' }));
    expect(await screen.findByText('Try again.')).toBeTruthy();
  });
});

describe('InboxNotes (AD10)', () => {
  it('lists notes and saves a new one, showing API errors on the field', async () => {
    actions.addInboxNoteAction.mockResolvedValueOnce({
      ok: false,
      message: 'Invalid',
      fieldErrors: { body: 'Use at most 1000 characters.' },
    });
    actions.addInboxNoteAction.mockResolvedValueOnce({ ok: true, data: {} });
    renderAdmin(
      <InboxNotes
        id={ID}
        notes={[
          {
            id: '7f3e2b1a-0000-4000-8000-000000000002',
            body: 'Called back.',
            author: null,
            createdAt: '2026-12-23T08:00:00.000Z',
            when: '23 Dec 2026, 10:00',
          },
        ]}
      />,
    );
    expect(screen.getByText('Called back.')).toBeTruthy();
    expect(screen.getByText('A former admin')).toBeTruthy();

    const save = screen.getByRole('button', { name: 'Save note' });
    expect(save.hasAttribute('disabled')).toBe(true);
    fireEvent.change(screen.getByLabelText('New note'), {
      target: { value: 'Sent the price list.' },
    });
    fireEvent.click(save);
    expect(await screen.findByText('Use at most 1000 characters.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Save note' }));
    expect(await screen.findByText('Note saved.')).toBeTruthy();
    expect((screen.getByLabelText('New note') as HTMLTextAreaElement).value).toBe('');
    expect(actions.addInboxNoteAction).toHaveBeenLastCalledWith(ID, {
      body: 'Sent the price list.',
    });
  });
});

describe('phoneLinks', () => {
  it('builds tel and WhatsApp links with the country code', () => {
    expect(phoneLinks('0788 123 456')).toEqual({
      tel: '+250788123456',
      whatsapp: 'https://wa.me/250788123456',
    });
  });
});
