import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import messages from '../../../../messages/en/admin-settings.json';
import { ToastProvider } from '@/components/ui/toast';
import { FeesForm } from './fees-form';

const actions = vi.hoisted(() => ({ saveFeesAction: vi.fn() }));
vi.mock('@/app/admin/settings/actions', () => actions);

const fees = { feePercent: 1, minimumFeeRwf: 500, minimumBudgetRwf: 10_000, trainingFeeDueDay: 5 };

const renderForm = () =>
  render(
    <NextIntlClientProvider locale="en" messages={messages} timeZone="Africa/Kigali">
      <ToastProvider closeLabel="Close">
        <FeesForm fees={fees} />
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

const percentInput = () => screen.getByLabelText(/Posting fee \(%\)/);

describe('FeesForm (AD11)', () => {
  it('previews the fee on a 300,000 RWF task as the values change', async () => {
    renderForm();
    expect(screen.getByText('A 300,000 RWF task costs 3,000 RWF to post.')).toBeTruthy();
    fireEvent.change(percentInput(), { target: { value: '1.5' } });
    expect(await screen.findByText('A 300,000 RWF task costs 4,500 RWF to post.')).toBeTruthy();
  });

  it('refuses invalid values and says when nothing changed', async () => {
    renderForm();
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Nothing has changed yet.')).toBeTruthy();
    fireEvent.change(percentInput(), { target: { value: '1.25' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Use at most one decimal place.')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('lists each change in the confirm dialog, then saves', async () => {
    actions.saveFeesAction.mockResolvedValue({ ok: true, data: {} });
    renderForm();
    fireEvent.change(percentInput(), { target: { value: '1.5' } });
    fireEvent.change(screen.getByLabelText(/Minimum task budget/), { target: { value: '20000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    const dialog = await screen.findByRole('dialog');
    const rows = within(dialog)
      .getAllByRole('listitem')
      .map((row) => row.textContent);
    expect(rows).toEqual([
      'Posting fee1% →  to 1.5%',
      'Minimum task budget10,000 RWF →  to 20,000 RWF',
    ]);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm change' }));
    await waitFor(() =>
      expect(actions.saveFeesAction).toHaveBeenCalledWith({
        feePercent: 1.5,
        minimumFeeRwf: 500,
        minimumBudgetRwf: 20_000,
        trainingFeeDueDay: 5,
      }),
    );
    expect(await screen.findByText('Fee settings saved.')).toBeTruthy();
  });
});
