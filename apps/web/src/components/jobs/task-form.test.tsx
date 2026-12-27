import { type PostingInfo, type Skill } from '@up-skills-hub/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import messages from '../../../messages/en/post-job.json';
import { attachmentProblem } from './attachments-field';
import { feeFor } from './cost-summary';
import { TaskForm } from './task-form';

const actions = vi.hoisted(() => ({ saveTaskAction: vi.fn() }));
vi.mock('@/app/(public)/jobs/new/actions', () => actions);
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));

const fees = { feePercent: 1, minimumFeeRwf: 500, minimumBudgetRwf: 10_000, trainingFeeDueDay: 5 };
const info: PostingInfo = { fees, employer: { name: 'Imena Ltd', logoUrl: null } };
const skill = (n: number, name: string): Skill => ({
  id: `00000000-0000-4000-8000-00000000000${n}`,
  name,
  category: 'SOFTWARE_DEVELOPMENT',
});
const skills = [
  skill(1, 'React'),
  skill(2, 'Figma'),
  skill(3, 'Node.js'),
  skill(4, 'SEO'),
  skill(5, 'WordPress'),
  skill(6, 'Excel'),
];

const renderForm = () =>
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <TaskForm info={info} skills={skills} task={null} />
    </NextIntlClientProvider>,
  );
const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => vi.clearAllMocks());

describe('feeFor and attachmentProblem (FR-PST-02)', () => {
  it('works the fee out from the settings, with the minimum', () => {
    expect(feeFor(300_000, fees)).toBe(3_000);
    expect(feeFor(15_000, fees)).toBe(500);
    expect(feeFor(undefined, fees)).toBeNull();
    expect(feeFor(12.5, fees)).toBeNull();
  });

  it('refuses other file types and files over 10 MB', () => {
    const file = (name: string, type: string, size = 10) =>
      new File([new Uint8Array(size)], name, { type });
    expect(attachmentProblem(file('brief.pdf', 'application/pdf'))).toBeNull();
    expect(attachmentProblem(file('logo.svg', 'image/svg+xml'))).toBe('type');
    expect(attachmentProblem(file('brief.exe', ''))).toBe('type');
    expect(attachmentProblem(file('big.pdf', 'application/pdf', 10 * 1024 * 1024 + 1))).toBe(
      'size',
    );
  });
});

describe('TaskForm (M5, FR-PST-01)', () => {
  it('shows the posting fee as the budget is typed', () => {
    renderForm();
    type(/^Budget/, '300,000');
    expect(screen.getAllByText('3,000 RWF')).toHaveLength(2);
    type(/^Budget/, '15000');
    expect(screen.getAllByText('500 RWF')).toHaveLength(2);
  });

  it('switches the deadline between days and a date', () => {
    renderForm();
    expect(screen.getByLabelText(/^Deadline/)).toHaveAttribute('type', 'number');
    fireEvent.click(screen.getByRole('radio', { name: 'Date' }));
    expect(screen.getByLabelText(/^Deadline/)).toHaveAttribute('type', 'date');
  });

  it('takes at most five skills', () => {
    renderForm();
    for (const name of ['React', 'Figma', 'Node.js', 'SEO']) {
      fireEvent.click(screen.getByRole('button', { name: `Add ${name}` }));
    }
    fireEvent.change(screen.getByLabelText('Search the skills list'), {
      target: { value: 'Word' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add WordPress' }));
    expect(screen.getByText('5 / 5 selected')).toBeInTheDocument();
    expect(screen.queryByLabelText('Search the skills list')).not.toBeInTheDocument();
    expect(screen.getByText(/the most a task can have/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Remove SEO' }));
    expect(screen.getByText('4 / 5 selected')).toBeInTheDocument();
  });

  it('refuses a budget under the minimum and wrong files before saving', async () => {
    renderForm();
    type(/^Task title/, 'Build company website');
    type(/^Description/, 'A responsive five-page website for our retail business in Kigali.');
    fireEvent.click(screen.getByRole('button', { name: 'Add React' }));
    type(/^Budget/, '5000');
    fireEvent.change(screen.getByLabelText(/^Attachments/), {
      target: { files: [new File(['x'], 'logo.svg', { type: 'image/svg+xml' })] },
    });
    expect(screen.getByText('Upload a PDF, PNG, JPG or DOCX file.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Continue to payment' }));
    expect(await screen.findByText('The budget must be at least 10,000 RWF.')).toBeInTheDocument();
    expect(actions.saveTaskAction).not.toHaveBeenCalled();
  });

  it('saves the task with its files, then opens the payment step', async () => {
    actions.saveTaskAction.mockResolvedValue({
      ok: true,
      data: { task: { id: 'task-1' } },
    });
    renderForm();
    type(/^Task title/, 'Build company website');
    type(/^Description/, 'A responsive five-page website for our retail business in Kigali.');
    fireEvent.click(screen.getByRole('button', { name: 'Add React' }));
    type(/^Budget/, '300000');
    const brief = new File(['%PDF-1.4'], 'brief.pdf', { type: 'application/pdf' });
    fireEvent.change(screen.getByLabelText(/^Attachments/), { target: { files: [brief] } });
    expect(screen.getByText('brief.pdf')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Continue to payment' }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/jobs/new/task-1/pay'));
    const [id, input, form] = actions.saveTaskAction.mock.calls[0]!;
    expect(id).toBeNull();
    expect(input).toMatchObject({
      title: 'Build company website',
      skillIds: [skills[0]!.id],
      budgetRwf: 300_000,
      deadlineKind: 'DAYS',
      deadlineDays: 14,
      deadlineDate: null,
    });
    expect((form as FormData).getAll('attachments')).toEqual([brief]);
  });
});
