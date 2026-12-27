import { ApplicationStatus, type ApplicantCard } from '@up-skills-hub/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import common from '../../../messages/en/common.json';
import jobs from '../../../messages/en/jobs.json';
import { ApplicationPanel } from './application-panel';
import { ApplyDrawer, toOptionalWholeNumber } from './apply-drawer';

const actions = vi.hoisted(() => ({ applyAction: vi.fn(), withdrawAction: vi.fn() }));
vi.mock('@/app/(public)/jobs/[id]/actions', () => actions);
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));

const TASK = '0d5a2c1e-1111-4222-8333-444455556666';
const card: ApplicantCard = {
  fullName: 'Test Trainee',
  photoUrl: null,
  headline: 'Frontend developer',
  skills: [
    { id: '00000000-0000-4000-8000-000000000001', name: 'React', category: 'SOFTWARE_DEVELOPMENT' },
  ],
  slug: 'test-trainee',
};
const messages = { ...common, ...jobs };
const wrap = (node: React.ReactNode) =>
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      {node}
    </NextIntlClientProvider>,
  );
const MESSAGE = 'I built three responsive company sites in React and can start on Monday.';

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

describe('toOptionalWholeNumber', () => {
  it('reads digits with separators and leaves empty fields out', () => {
    expect(toOptionalWholeNumber('250,000')).toBe(250_000);
    expect(toOptionalWholeNumber(' 250 000 ')).toBe(250_000);
    expect(toOptionalWholeNumber('')).toBeNull();
    expect(Number.isNaN(toOptionalWholeNumber('abc'))).toBe(true);
  });
});

describe('ApplyDrawer (M4, FR-JOB-03)', () => {
  const open = () => {
    wrap(
      <ApplyDrawer taskId={TASK} title="Build company website" budgetRwf={300_000} card={card} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Apply for this task' }));
  };

  it('shows the card the employer will see and a live character count', () => {
    open();
    expect(screen.getByText('Card the employer will see')).toBeInTheDocument();
    expect(screen.getByText('Frontend developer')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Cover message/), { target: { value: 'Hello' } });
    expect(screen.getByText('5 / 1000')).toBeInTheDocument();
  });

  it('asks for a longer cover message before sending anything', async () => {
    open();
    fireEvent.change(screen.getByLabelText(/Cover message/), { target: { value: 'Too short' } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit application' }));
    expect(await screen.findByText('Write at least 30 characters.')).toBeInTheDocument();
    expect(actions.applyAction).not.toHaveBeenCalled();
  });

  it('sends the message with the optional price and days, then refreshes the page', async () => {
    actions.applyAction.mockResolvedValue({ ok: true, data: {} });
    open();
    fireEvent.change(screen.getByLabelText(/Cover message/), { target: { value: MESSAGE } });
    fireEvent.change(screen.getByLabelText(/Proposed price/), { target: { value: '280,000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit application' }));
    await waitFor(() =>
      expect(actions.applyAction).toHaveBeenCalledWith(TASK, {
        coverMessage: MESSAGE,
        proposedPriceRwf: 280_000,
        deliveryDays: null,
      }),
    );
    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
  });

  it('shows the API’s message when the task closed meanwhile', async () => {
    actions.applyAction.mockResolvedValue({
      ok: false,
      message: 'This task is no longer taking applications.',
    });
    open();
    fireEvent.change(screen.getByLabelText(/Cover message/), { target: { value: MESSAGE } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit application' }));
    expect(
      await screen.findByText('This task is no longer taking applications.'),
    ).toBeInTheDocument();
    expect(router.refresh).not.toHaveBeenCalled();
  });
});

describe('ApplicationPanel (M4, FR-JOB-04)', () => {
  const application = {
    id: '11111111-1111-4111-8111-111111111111',
    status: ApplicationStatus.PENDING,
    coverMessage: MESSAGE,
    proposedPriceRwf: null,
    deliveryDays: 5,
    appliedAt: '2026-12-27T09:00:00.000Z',
  };

  it('shows when they applied and withdraws after confirming', async () => {
    actions.withdrawAction.mockResolvedValue({ ok: true, data: {} });
    wrap(<ApplicationPanel taskId={TASK} employer="Imena Ltd" application={application} />);
    expect(screen.getByText('Application sent on 27 Dec 2026')).toBeInTheDocument();
    expect(screen.getByText('5 days')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Withdraw application' }));
    expect(actions.withdrawAction).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Withdraw' }));
    await waitFor(() => expect(actions.withdrawAction).toHaveBeenCalledWith(TASK));
    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
  });

  it('offers no Withdraw once the employer has chosen', () => {
    wrap(
      <ApplicationPanel
        taskId={TASK}
        employer="Imena Ltd"
        application={{ ...application, status: ApplicationStatus.SELECTED }}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Withdraw application' })).not.toBeInTheDocument();
  });
});
