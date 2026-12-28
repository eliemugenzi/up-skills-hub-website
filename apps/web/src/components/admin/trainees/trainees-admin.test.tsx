import { MemberKind, TraineeAccountStatus, TraineeBulkAction } from '@up-skills-hub/shared';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { type ReactElement } from 'react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import traineeMessages from '../../../../messages/en/admin-trainees.json';
import trainerMessages from '../../../../messages/en/admin-trainers.json';
import { EnrolmentBadges } from './enrolment-badges';
import { ImportTrainees } from './import-trainees';
import { TraineeTable } from './trainee-table';
import { chooseOption } from '@/components/ui/select-test-utils';

const actions = vi.hoisted(() => ({
  createTraineeAction: vi.fn(),
  updateTraineeAction: vi.fn(),
  resetPasswordAction: vi.fn(),
  setActiveAction: vi.fn(),
  bulkTraineesAction: vi.fn(),
  setBadgeAction: vi.fn(),
  setStageAction: vi.fn(),
  importTraineesAction: vi.fn(),
  changeTrainerAction: vi.fn(),
}));
vi.mock('@/app/admin/trainees/actions', () => actions);

const messages = { ...traineeMessages, ...trainerMessages };

const renderAdmin = (ui: ReactElement) =>
  render(
    <NextIntlClientProvider locale="en" messages={messages} timeZone="Africa/Kigali">
      {ui}
    </NextIntlClientProvider>,
  );

const person = (id: string, fullName: string) => ({
  id,
  memberId: `USH-2026-000${id}`,
  kind: MemberKind.TRAINEE,
  fullName,
  email: `${id}@example.com`,
  phone: '0788 000 000',
  status: TraineeAccountStatus.ACTIVE,
  programs: ['Frontend Development'],
  trainers: [
    {
      enrolmentId: `00000000-0000-4000-8000-00000000000${id}`,
      programId: '00000000-0000-4000-8000-0000000000fd',
      programName: 'Frontend Development',
      code: 'FD',
      trainer:
        id === '1' ? { id: '00000000-0000-4000-8000-0000000000aa', name: 'Jean Paul' } : null,
    },
  ],
  createdAt: '2026-12-01T08:00:00.000Z',
  lastLoginAt: null,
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

describe('TraineeTable bulk actions (Ad2)', () => {
  it('shows the bulk bar only once someone is selected', () => {
    renderAdmin(<TraineeTable trainees={[person('1', 'Ann One'), person('2', 'Ben Two')]} />);
    expect(screen.queryByRole('region', { name: /selected/ })).toBeNull();
    // The table and the phone cards both have a box per person; the first is the table's.
    fireEvent.click(screen.getAllByRole('checkbox', { name: 'Select Ann One' })[0]!);
    expect(screen.getByRole('region', { name: '1 selected' })).toBeTruthy();
  });

  it('confirms before deactivating and sends every selected id', async () => {
    actions.bulkTraineesAction.mockResolvedValue({ ok: true, data: { done: 2, skipped: 0 } });
    renderAdmin(<TraineeTable trainees={[person('1', 'Ann One'), person('2', 'Ben Two')]} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select everyone on this page' }));
    const bar = screen.getByRole('region', { name: '2 selected' });
    fireEvent.click(within(bar).getByRole('button', { name: /Deactivate/ }));
    expect(actions.bulkTraineesAction).not.toHaveBeenCalled();
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Yes, continue' }));
    await waitFor(() =>
      expect(actions.bulkTraineesAction).toHaveBeenCalledWith({
        action: TraineeBulkAction.DEACTIVATE,
        ids: ['1', '2'],
      }),
    );
    expect(await screen.findByText('2 accounts updated.')).toBeTruthy();
  });
});

describe('ImportTrainees (Ad2)', () => {
  const open = () => {
    renderAdmin(<ImportTrainees />);
    fireEvent.click(screen.getByRole('button', { name: 'Import CSV' }));
    return screen.getByRole('dialog');
  };
  const csv = () => new File(['full_name,email\n'], 'people.csv', { type: 'text/csv' });

  it('refuses a file that is not a CSV before sending it', () => {
    const dialog = open();
    fireEvent.change(dialog.querySelector('input[type=file]')!, {
      target: { files: [new File(['x'], 'people.xlsx')] },
    });
    expect(within(dialog).getByText(messages.AdminTrainees.import.fileType)).toBeTruthy();
    expect(
      (within(dialog).getByRole('button', { name: 'Check the file' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });

  it('checks first, lists problems and creates nothing', async () => {
    actions.importTraineesAction.mockResolvedValue({
      ok: true,
      data: {
        dryRun: true,
        fileErrors: [],
        created: 0,
        rows: [
          {
            line: 2,
            fullName: 'Bad Row',
            email: 'nope',
            kind: MemberKind.TRAINEE,
            programs: [],
            errors: ['Email is not valid.'],
            memberId: null,
          },
        ],
      },
    });
    const dialog = open();
    fireEvent.change(dialog.querySelector('input[type=file]')!, { target: { files: [csv()] } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Check the file' }));
    expect(await within(dialog).findByText('Email is not valid.')).toBeTruthy();
    const body = actions.importTraineesAction.mock.calls[0]![0] as FormData;
    expect(body.get('dryRun')).toBe('true');
    expect(within(dialog).queryByRole('button', { name: /^Create/ })).toBeNull();
  });

  it('creates the accounts only after a clean check', async () => {
    const row = {
      line: 2,
      fullName: 'Good Row',
      email: 'good@example.com',
      kind: MemberKind.TRAINEE,
      programs: ['Frontend Development'],
      errors: [],
      memberId: null,
    };
    actions.importTraineesAction
      .mockResolvedValueOnce({
        ok: true,
        data: { dryRun: true, fileErrors: [], created: 0, rows: [row] },
      })
      .mockResolvedValueOnce({
        ok: true,
        data: {
          dryRun: false,
          fileErrors: [],
          created: 1,
          rows: [{ ...row, memberId: 'USH-2026-0009' }],
        },
      });
    const dialog = open();
    fireEvent.change(dialog.querySelector('input[type=file]')!, { target: { files: [csv()] } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Check the file' }));
    fireEvent.click(await within(dialog).findByRole('button', { name: /Create 1 account/ }));
    expect(await within(dialog).findByText(/USH-2026-0009/)).toBeTruthy();
    const second = actions.importTraineesAction.mock.calls[1]![0] as FormData;
    expect(second.get('dryRun')).toBe('false');
  });
});

describe('EnrolmentBadges (Ad2)', () => {
  const enrolment = {
    id: 'enr-1',
    programSlug: 'frontend-development',
    programName: 'Frontend Development',
    optionLabel: null,
    mode: 'ONSITE' as const,
    status: 'ACTIVE' as const,
    completedOn: null,
    internship: false,
    internshipTrack: null,
    stage: null,
    createdAt: '2026-12-01T08:00:00.000Z',
  };

  it('awards the completion badge with the chosen date', async () => {
    actions.setBadgeAction.mockResolvedValue({ ok: true, data: undefined });
    renderAdmin(<EnrolmentBadges traineeId="t-1" fullName="Ann One" enrolments={[enrolment]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Mark completed' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Completion date/), {
      target: { value: '2026-12-01' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Give the badge' }));
    await waitFor(() =>
      expect(actions.setBadgeAction).toHaveBeenCalledWith('t-1', 'enr-1', '2026-12-01'),
    );
  });

  it('saves the internship stage as soon as it is chosen', async () => {
    actions.setStageAction.mockResolvedValue({ ok: true, data: undefined });
    renderAdmin(
      <EnrolmentBadges
        traineeId="t-1"
        fullName="Ann One"
        enrolments={[{ ...enrolment, internship: true, internshipTrack: 'ICT', mode: null }]}
        stages={['Registration', 'Orientation', 'Project Assignment']}
      />,
    );
    chooseOption(screen.getByLabelText('Internship stage'), '2. Orientation');
    await waitFor(() => expect(actions.setStageAction).toHaveBeenCalledWith('t-1', 'enr-1', 2));
    expect(await screen.findByText(/Stage saved/)).toBeTruthy();
    expect(
      within(screen.getByRole('listbox', { hidden: true })).getByRole('option', {
        name: '3. Project Assignment',
        hidden: true,
      }),
    ).toBeTruthy();
  });

  it('has no stage for a course', () => {
    renderAdmin(
      <EnrolmentBadges
        traineeId="t-1"
        fullName="Ann One"
        enrolments={[enrolment]}
        stages={['Registration']}
      />,
    );
    expect(screen.queryByLabelText('Internship stage')).toBeNull();
  });

  it('shows the API error inside the dialog', async () => {
    actions.setBadgeAction.mockResolvedValue({
      ok: false,
      message: 'The date cannot be in the future.',
      fieldErrors: { completedOn: 'The date cannot be in the future.' },
    });
    renderAdmin(<EnrolmentBadges traineeId="t-1" fullName="Ann One" enrolments={[enrolment]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Mark completed' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Give the badge' }));
    expect(await within(dialog).findByText('The date cannot be in the future.')).toBeTruthy();
  });
});

describe('TraineeTable trainers (SRD 5.2)', () => {
  const trainers = [
    {
      id: '00000000-0000-4000-8000-0000000000aa',
      name: 'Jean Paul',
      activeCount: 14,
      subjects: [],
    },
    {
      id: '00000000-0000-4000-8000-0000000000bb',
      name: 'Diane',
      activeCount: 3,
      subjects: [
        {
          programId: '00000000-0000-4000-8000-0000000000fd',
          levelCode: null,
          track: null,
          programName: 'Frontend Development',
          code: 'FD',
        },
      ],
    },
  ];

  it('shows each trainer, or Unassigned', () => {
    renderAdmin(<TraineeTable trainees={[person('1', 'Ann One'), person('2', 'Ben Two')]} />);
    expect(screen.getAllByText('Jean Paul').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Unassigned').length).toBeGreaterThan(0);
  });

  it('bulk-assigns the shared program, suggesting who teaches it, with a reason', async () => {
    actions.changeTrainerAction.mockResolvedValue({ ok: true, data: { changed: 2 } });
    renderAdmin(
      <TraineeTable
        trainees={[person('1', 'Ann One'), person('2', 'Ben Two')]}
        trainers={trainers}
      />,
    );
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select everyone on this page' }));
    fireEvent.click(screen.getByRole('button', { name: /Assign trainer/ }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Program: Frontend Development (FD)')).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Assign to 2 people' }));
    expect(await within(dialog).findByText('Give a reason for the change.')).toBeTruthy();
    expect(actions.changeTrainerAction).not.toHaveBeenCalled();
    fireEvent.change(within(dialog).getByLabelText(/Reason/), { target: { value: 'New intake' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Assign to 2 people' }));
    await waitFor(() =>
      expect(actions.changeTrainerAction).toHaveBeenCalledWith({
        enrolmentIds: [
          '00000000-0000-4000-8000-000000000001',
          '00000000-0000-4000-8000-000000000002',
        ],
        // Diane teaches Frontend Development, so she is suggested first.
        trainerId: '00000000-0000-4000-8000-0000000000bb',
        reason: 'New intake',
      }),
    );
    expect(await screen.findByText('Diane is now the trainer for 2 people.')).toBeTruthy();
  });
});
