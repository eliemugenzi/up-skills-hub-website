import {
  type AdminInternship,
  type AdminProgram,
  type AdminProgramSummary,
} from '@up-skills-hub/shared';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { type ReactElement } from 'react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import common from '../../../../messages/en/common.json';
import content from '../../../../messages/en/admin-content.json';
import site from '../../../../messages/en/admin-site.json';
import programs from '../../../../messages/en/admin-programs.json';
import courseCard from '../../../../messages/en/course-card.json';
import { ToastProvider } from '@/components/ui/toast';
import { InternshipForm, toInternshipInput } from './internship-form';
import { ProgramActions } from './program-actions';
import { ProgramForm, toProgramInput } from './program-form';

const actions = vi.hoisted(() => ({
  saveProgramAction: vi.fn(),
  duplicateProgramAction: vi.fn(),
  programVisibilityAction: vi.fn(),
  moveProgramAction: vi.fn(),
  deleteProgramAction: vi.fn(),
  programFileAction: vi.fn(),
  removeOutlineAction: vi.fn(),
  saveInternshipAction: vi.fn(),
}));
vi.mock('@/app/admin/programs/actions', () => actions);
vi.mock('@/app/admin/content/actions', () => ({
  publishSectionAction: vi.fn(),
  sectionImageAction: vi.fn(),
}));
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));

const messages = { ...common, ...content, ...site, ...programs, ...courseCard };
const renderAdmin = (ui: ReactElement) =>
  render(
    <NextIntlClientProvider locale="en" messages={messages} timeZone="Africa/Kigali">
      <ToastProvider closeLabel="Close">{ui}</ToastProvider>
    </NextIntlClientProvider>,
  );

const SUMMARY: AdminProgramSummary = {
  id: '7f3e2b1a-0000-4000-8000-000000000010',
  kind: 'TRAINING',
  number: 4,
  slug: 'frontend-development',
  code: 'FD',
  levelCodes: [],
  name: 'Frontend Development',
  category: 'SOFTWARE_DEVELOPMENT',
  fee: 70_000,
  paymentFrequency: 'MONTHLY',
  duration: { value: 4, unit: 'MONTHS' },
  modes: ['ONSITE'],
  published: true,
  enrolled: 0,
  deletable: true,
};

const PROGRAM = {
  ...SUMMARY,
  icon: 'code',
  shortDescription: 'Build websites.',
  overview: '',
  level: '',
  schedule: [],
  startAnytime: true,
  skillsLearned: ['HTML'],
  jobs: [],
  tools: [],
  businessIdeas: [],
  requirements: [],
  faqs: [],
  options: {
    kind: 'LEVELS',
    items: [
      {
        id: '7f3e2b1a-0000-4000-8000-000000000020',
        slug: 'a1',
        label: 'A1',
        visible: true,
        inUse: true,
      },
    ],
  },
  slugLocked: true,
  outline: null,
  imageUrl: null,
} as unknown as AdminProgram;

const INTERNSHIP: AdminInternship = {
  id: '7f3e2b1a-0000-4000-8000-000000000030',
  slug: 'academic-internship',
  published: true,
  name: 'Academic Internship',
  shortDescription: 'Real projects.',
  durationNote: '',
  levels: [
    {
      level: 'TVET',
      duration: '3 months',
      programFee: 0,
      mentorshipFee: 50_000,
      requirements: 'A letter.',
    },
  ],
  intro: 'Turn knowledge into experience.',
  steps: [
    { title: 'Registration', text: 'Get your ID.' },
    { title: 'Orientation', text: 'Meet the team.' },
    { title: 'Project', text: 'Build it.' },
  ],
  areas: [{ icon: 'code', title: 'ICT', fields: ['Software Engineering'] }],
  registrationFee: 5000,
  highestStage: 3,
};

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.open = true;
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.open = false;
  });
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe('toProgramInput', () => {
  const base = {
    name: 'X',
    slug: 'x',
    code: ' fd ',
    category: 'SOFTWARE_DEVELOPMENT',
    icon: 'code',
    shortDescription: 'x',
    overview: '',
    level: '',
    toBeConfirmed: false,
    fee: '70,000',
    paymentFrequency: 'MONTHLY',
    durationValue: '4',
    durationUnit: 'MONTHS',
    modes: ['ONSITE'],
    schedule: {
      ONSITE: { days: 'Mon–Fri', time: '', location: '' },
      ONLINE: { days: 'Sat', time: '', location: '' },
    },
    startAnytime: true,
    skillsLearned: [{ value: 'HTML' }],
    jobs: [],
    tools: [],
    businessIdeas: [],
    requirements: [],
    faqs: [],
    hasOptions: false,
    optionsKind: 'LEVELS',
    options: [],
  } as const;

  it('turns typed amounts into numbers and keeps only offered modes’ schedules', () => {
    const input = toProgramInput(structuredClone(base) as never);
    expect(input.fee).toBe(70_000);
    expect(input.duration).toEqual({ value: 4, unit: 'MONTHS' });
    expect(input.schedule).toEqual([{ mode: 'ONSITE', days: 'Mon–Fri', time: '', location: '' }]);
    expect(input.skillsLearned).toEqual(['HTML']);
    expect(input.options).toBeNull();
    expect(input.code).toBe('FD');
  });

  it('sends each language level’s code, and none for exams (FR-ID-06)', () => {
    const levels = {
      ...structuredClone(base),
      code: '',
      hasOptions: true,
      options: [{ id: null, label: 'English A1', code: 'en', visible: true, inUse: false }],
    };
    const input = toProgramInput(levels as never);
    expect(input.code).toBeNull();
    expect(input.options?.items[0]?.code).toBe('EN');
    const exams = toProgramInput({ ...levels, optionsKind: 'EXAMS' } as never);
    expect(exams.options?.items[0]?.code).toBeNull();
  });

  it('sends no fee or duration while they are to be confirmed', () => {
    const input = toProgramInput({ ...structuredClone(base), toBeConfirmed: true } as never);
    expect(input.fee).toBeNull();
    expect(input.duration).toBeNull();
  });
});

describe('toInternshipInput', () => {
  it('turns amounts into numbers and an area’s fields into a list', () => {
    const input = toInternshipInput({
      name: 'A',
      shortDescription: 'B',
      durationNote: '',
      intro: 'C',
      levels: [
        { level: 'L', duration: 'D', programFee: '0', mentorshipFee: '50,000', requirements: 'R' },
      ],
      steps: [{ title: 'S', text: 'T' }],
      areas: [{ icon: 'code', title: 'ICT', fields: 'Software, IT ,  ' }],
    });
    expect(input.levels[0]).toMatchObject({ programFee: 0, mentorshipFee: 50_000 });
    expect(input.areas[0]!.fields).toEqual(['Software', 'IT', '']);
  });
});

describe('ProgramForm', () => {
  it('fills the slug from the name for a new program and shows the estimated total', async () => {
    renderAdmin(<ProgramForm program={null} registrationFee={5000} />);
    fireEvent.change(screen.getByLabelText(/^Program name/), {
      target: { value: 'Mobile Apps & Flutter' },
    });
    expect(screen.getByLabelText(/^Web address/)).toHaveValue('mobile-apps-flutter');
    fireEvent.change(screen.getByLabelText(/^Tuition fee/), { target: { value: '60000' } });
    fireEvent.change(screen.getByLabelText(/^Length/), { target: { value: '3' } });
    expect(
      await screen.findByText(
        'Estimated total: 180,000 RWF (3 × 60,000 RWF / month) + 5,000 RWF registration fee',
      ),
    ).toBeInTheDocument();
  });

  it('keeps a code used in Trainee IDs read-only (FR-ID-06)', () => {
    renderAdmin(
      <ProgramForm program={{ ...PROGRAM, code: 'FD', codeLocked: true }} registrationFee={5000} />,
    );
    expect(screen.getByLabelText(/^Program code/)).toHaveAttribute('readonly');
    expect(screen.getByText('Fixed: Trainee IDs already use this code.')).toBeInTheDocument();
  });

  it('keeps a published program’s slug read-only and an option in use unremovable', () => {
    renderAdmin(<ProgramForm program={PROGRAM} registrationFee={5000} />);
    expect(screen.getByLabelText(/^Web address/)).toHaveAttribute('readonly');
    expect(screen.getByText(/Fixed since the program was first published/)).toBeInTheDocument();
    expect(screen.getByText(/hide it instead of removing it/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove option 1' })).not.toBeInTheDocument();
  });

  it('shows the API’s field errors', async () => {
    actions.saveProgramAction.mockResolvedValue({
      ok: false,
      message: 'Check the highlighted fields.',
      fieldErrors: { slug: 'Another program uses this address.' },
    });
    renderAdmin(<ProgramForm program={null} registrationFee={5000} />);
    fireEvent.change(screen.getByLabelText(/^Program name/), { target: { value: 'Frontend' } });
    fireEvent.change(screen.getByLabelText(/^Program code/), { target: { value: 'fe' } });
    fireEvent.change(screen.getByLabelText(/^Short description/), { target: { value: 'x' } });
    fireEvent.change(screen.getByLabelText(/^Tuition fee/), { target: { value: '1000' } });
    fireEvent.change(screen.getByLabelText(/^Length/), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save program' }));
    expect(await screen.findByText('Another program uses this address.')).toBeInTheDocument();
    expect(router.push).not.toHaveBeenCalled();
  });

  it('opens the new program after adding it', async () => {
    actions.saveProgramAction.mockResolvedValue({ ok: true, id: 'new-id' });
    renderAdmin(<ProgramForm program={null} registrationFee={5000} takenCodes={['FR']} />);
    // FR-ID-06: the code follows the name, skipping codes in use.
    fireEvent.change(screen.getByLabelText(/^Program name/), { target: { value: 'Frontend' } });
    expect(screen.getByLabelText(/^Program code/)).toHaveValue('FRO');
    expect(screen.getByText(/^Made from the name/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/^Short description/), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('checkbox', { name: /Fee and duration to be confirmed/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Save program' }));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/admin/programs/new-id'));
    expect(actions.saveProgramAction.mock.calls[0]![1]).toMatchObject({
      code: 'FRO',
      fee: null,
      duration: null,
    });
  });
});

describe('ProgramActions', () => {
  it('asks before unpublishing', async () => {
    actions.programVisibilityAction.mockResolvedValue({ ok: true });
    renderAdmin(<ProgramActions program={SUMMARY} position={{ index: 0, count: 2 }} />);
    expect(screen.getByRole('button', { name: 'Move Frontend Development up' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'More actions for Frontend Development' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Unpublish' }));
    expect(actions.programVisibilityAction).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Unpublish' }));
    await waitFor(() =>
      expect(actions.programVisibilityAction).toHaveBeenCalledWith(SUMMARY.id, false),
    );
  });

  it('offers Delete only when nobody registered, and no arrows while filtered', () => {
    renderAdmin(<ProgramActions program={{ ...SUMMARY, deletable: false }} position={null} />);
    fireEvent.click(screen.getByRole('button', { name: 'More actions for Frontend Development' }));
    expect(screen.getByRole('menuitem', { name: 'Duplicate' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Delete' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Move .* up/ })).not.toBeInTheDocument();
  });
});

describe('InternshipForm', () => {
  it('keeps as many stages as the furthest intern has reached', () => {
    renderAdmin(<InternshipForm internship={INTERNSHIP} />);
    expect(
      screen.getByText('An intern is at stage 3, so keep at least 3 stages.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Remove Stage/ })).not.toBeInTheDocument();
    expect(screen.getByText(/Registration fee: 5,000 RWF/)).toBeInTheDocument();
  });

  it('saves the levels with numbers', async () => {
    actions.saveInternshipAction.mockResolvedValue({ ok: true });
    renderAdmin(<InternshipForm internship={INTERNSHIP} />);
    fireEvent.change(screen.getByLabelText(/^Mentorship & certificate fee/), {
      target: { value: '55,000' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save internship' }));
    await waitFor(() => expect(actions.saveInternshipAction).toHaveBeenCalled());
    expect(actions.saveInternshipAction.mock.calls[0]![0].levels[0]).toMatchObject({
      mentorshipFee: 55_000,
    });
  });
});
