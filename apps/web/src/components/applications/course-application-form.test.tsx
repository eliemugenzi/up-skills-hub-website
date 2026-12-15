import { fireEvent, screen, waitFor } from '@testing-library/react';
import { type EnrolmentInfo } from '@up-skills-hub/shared';
import { CourseApplicationForm } from './course-application-form';
import { type PickerProgram } from './program-picker';
import { renderWithMessages } from './test-utils';

const programs: PickerProgram[] = [
  {
    slug: 'frontend-development',
    name: 'Frontend Development',
    category: 'software-development',
    duration: '3 months',
    monthlyFee: 70000,
  },
  {
    slug: 'machine-learning',
    name: 'Machine Learning',
    category: 'ai-data',
    duration: '3 months',
    monthlyFee: 80000,
  },
];
const languages = [{ slug: 'french-a1-b2', name: 'French A1–B2' }];
const enrolment: EnrolmentInfo = {
  registrationFee: 5000,
  mobileMoney: { code: '1329338', name: 'UP SKILLS HUB' },
  area: 'Remera',
  campus: 'Remera, KG 173 Street',
  office: 'our office in Remera',
};

function renderForm(action = vi.fn(), initialPrograms = ['frontend-development']) {
  renderWithMessages(
    <CourseApplicationForm
      programs={programs}
      languages={languages}
      initialPrograms={initialPrograms}
      enrolment={enrolment}
      action={action}
    />,
  );
  return action;
}

const continueButton = () => screen.getByRole('button', { name: 'Continue' });

async function completeSteps() {
  fireEvent.click(screen.getByLabelText(/Onsite – Remera/));
  fireEvent.click(continueButton());
  await screen.findByRole('heading', { level: 2, name: 'About you' });
  fireEvent.change(screen.getByLabelText(/Full name/), { target: { value: 'Test Applicant' } });
  fireEvent.change(screen.getByLabelText(/^Email/), { target: { value: 'test@example.com' } });
  fireEvent.change(screen.getByLabelText(/Phone number/), { target: { value: '788 123 456' } });
  fireEvent.click(screen.getByLabelText('Female'));
  fireEvent.change(screen.getByLabelText(/Home address/), { target: { value: 'Remera, Kigali' } });
  fireEvent.click(continueButton());
  await screen.findByRole('heading', { level: 2, name: 'Education' });
  fireEvent.change(screen.getByLabelText(/Current school/), {
    target: { value: 'University of Rwanda' },
  });
  fireEvent.change(screen.getByLabelText(/Department or field/), {
    target: { value: 'Computer Science' },
  });
  fireEvent.click(screen.getByLabelText('University'));
  fireEvent.click(continueButton());
  await screen.findByRole('heading', { level: 2, name: 'Payment & confirm' });
  fireEvent.click(screen.getByLabelText(/I confirm the information is correct/));
  fireEvent.click(screen.getByLabelText(/I agree that Up Skills Hub may process/));
}

describe('CourseApplicationForm (P4 registration)', () => {
  it('starts on step 1 with the program from the URL selected', () => {
    renderForm();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Register with Up Skills Hub' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove Frontend Development' })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Frontend Development' })).toBeChecked();
    expect(screen.getByText('3 months · 80,000 RWF/mo')).toBeInTheDocument();
  });

  it('searches programs by name or category and keeps choices', () => {
    renderForm();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search programs' }), {
      target: { value: 'ai & data' },
    });
    expect(
      screen.queryByRole('checkbox', { name: 'Frontend Development' }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Machine Learning' }));
    expect(screen.getByRole('button', { name: 'Remove Machine Learning' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove Frontend Development' })).toBeInTheDocument();
  });

  it('does not continue without something to learn and a mode', async () => {
    renderForm(vi.fn(), []);
    fireEvent.click(continueButton());
    expect(
      await screen.findByText(
        'Choose at least one program, a language course or the internship track.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Choose onsite or online.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2, name: 'About you' })).not.toBeInTheDocument();
  });

  it('accepts the internship track instead of a program', async () => {
    renderForm(vi.fn(), []);
    fireEvent.click(screen.getByLabelText(/Academic Internship/));
    fireEvent.click(screen.getByLabelText(/Online – self-coaching/));
    fireEvent.click(continueButton());
    expect(await screen.findByRole('heading', { level: 2, name: 'About you' })).toHaveFocus();
  });

  it('submits all four steps and shows the confirmation', async () => {
    const action = renderForm(vi.fn().mockResolvedValue({ ok: true }));
    await completeSteps();
    expect(screen.getByText('Mobile Money: 1329338 (Name: UP SKILLS HUB)')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Submit registration' }));
    const heading = await screen.findByRole('heading', { name: 'Registration received!' });
    expect(heading).toHaveFocus();
    const formData = action.mock.calls[0]![0] as FormData;
    expect(formData.getAll('programSlugs')).toEqual(['frontend-development']);
    expect(formData.get('mode')).toBe('onsite');
    expect(formData.get('gender')).toBe('female');
    expect(formData.get('educationLevel')).toBe('university');
    expect(formData.get('consent')).toBe('true');
    expect(formData.get('feeTerms')).toBe('true');
    expect(formData.get('website')).toBe('');
  });

  it('requires the fee confirmation and consent on the last step', async () => {
    const action = renderForm();
    await completeSteps();
    fireEvent.click(screen.getByLabelText(/I confirm the information is correct/));
    fireEvent.click(screen.getByRole('button', { name: 'Submit registration' }));
    expect(
      await screen.findByText('Please confirm to submit your registration.'),
    ).toBeInTheDocument();
    expect(action).not.toHaveBeenCalled();
  });

  it('refuses a payment screenshot of the wrong type', async () => {
    renderForm();
    await completeSteps();
    const input = document.getElementById('paymentProof') as HTMLInputElement;
    fireEvent.change(input, {
      target: { files: [new File(['x'], 'notes.txt', { type: 'text/plain' })] },
    });
    expect(await screen.findByText('Upload a PNG, JPG or PDF file.')).toBeInTheDocument();
  });

  it('shows an error alert when sending fails', async () => {
    renderForm(vi.fn().mockResolvedValue({ ok: false, reason: 'failed' }));
    await completeSteps();
    fireEvent.click(screen.getByRole('button', { name: 'Submit registration' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(/Something went wrong/),
    );
  });
});
