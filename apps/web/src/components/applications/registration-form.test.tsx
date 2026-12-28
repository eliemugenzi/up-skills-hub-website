import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { type EnrolmentInfo } from '@up-skills-hub/shared';
import { normalizeSearchText } from '@/components/courses/program-search';
import { countryOptions } from '@/lib/countries';
import { RegistrationForm } from './registration-form';
import { type PickerProgram } from './program-picker';
import { renderWithMessages } from './test-utils';
import { chooseOption } from '@/components/ui/select-test-utils';

const programs: PickerProgram[] = [
  {
    slug: 'frontend-development',
    name: 'Frontend Development',
    category: 'SOFTWARE_DEVELOPMENT',
    duration: { value: 3, unit: 'MONTHS' },
    fee: 70000,
    paymentFrequency: 'MONTHLY',
    modes: ['ONSITE', 'ONLINE'],
    keywords: normalizeSearchText('Frontend Development Software Development React'),
  },
  {
    slug: 'machine-learning',
    name: 'Machine Learning',
    category: 'AI_DATA',
    duration: { value: 3, unit: 'MONTHS' },
    fee: 80000,
    paymentFrequency: 'MONTHLY',
    // Offered online only: nothing to choose.
    modes: ['ONLINE'],
    keywords: normalizeSearchText('Machine Learning AI & Data Python'),
  },
  {
    slug: 'cpa-examination-preparation',
    name: 'CPA Examination Preparation',
    category: 'ACCOUNTING_FINANCE',
    duration: null,
    fee: null,
    paymentFrequency: 'ONCE',
    modes: ['ONSITE', 'ONLINE'],
    keywords: normalizeSearchText('CPA Examination Preparation Accounting & Finance'),
  },
];
const languages = [
  { slug: 'french-a1', name: 'French A1', modes: ['ONSITE', 'ONLINE'] },
  {
    slug: 'english-exam-preparation',
    name: 'English Exam Preparation',
    modes: ['ONSITE', 'ONLINE'],
  },
] satisfies { slug: string; name: string; modes: ('ONSITE' | 'ONLINE')[] }[];
const enrolment: EnrolmentInfo = {
  registrationFee: 5000,
  mobileMoney: { code: '1329338', name: 'UP SKILLS HUB' },
  area: 'Remera',
  campus: 'Remera, KG 173 Street',
  office: 'our office in Remera',
};

const countries = countryOptions();

function renderForm(
  action = vi.fn(),
  initialPrograms = ['frontend-development'],
  { initialInternship = false } = {},
) {
  renderWithMessages(
    <RegistrationForm
      programs={programs}
      languages={languages}
      countries={countries}
      defaultCountry="RW"
      initialPrograms={initialPrograms}
      initialInternship={initialInternship}
      enrolment={enrolment}
      action={action}
    />,
  );
  return action;
}

/** Picks onsite or online for one chosen program. */
function chooseMode(program: string, mode: 'Onsite' | 'Online') {
  const group = screen.getByRole('radiogroup', { name: `How you will follow ${program}` });
  fireEvent.click(within(group).getByRole('radio', { name: mode }));
}

async function goToAboutYou() {
  chooseMode('Frontend Development', 'Onsite');
  fireEvent.click(continueButton());
  await screen.findByRole('heading', { level: 2, name: 'About you' });
}

function fillAboutYou(phone = '788 123 456') {
  fireEvent.change(screen.getByLabelText(/Full name/), { target: { value: 'Test Applicant' } });
  fireEvent.change(screen.getByLabelText(/^Email/), { target: { value: 'test@example.com' } });
  fireEvent.change(screen.getByLabelText(/Phone number/), { target: { value: phone } });
  fireEvent.click(screen.getByLabelText('Female'));
  fireEvent.change(screen.getByLabelText(/Home address/), { target: { value: 'Remera, Kigali' } });
}

function chooseCountry(search: string, name: string) {
  const input = screen.getByRole('combobox', { name: /Country/ });
  fireEvent.change(input, { target: { value: search } });
  fireEvent.click(screen.getByRole('option', { name }));
}

const continueButton = () => screen.getByRole('button', { name: 'Continue' });

async function completeSteps() {
  if (screen.queryByRole('radiogroup', { name: 'How you will follow Frontend Development' })) {
    chooseMode('Frontend Development', 'Onsite');
  }
  const area = screen.queryByRole('combobox', { name: /Internship area/ });
  if (area) chooseOption(area, 'ICT & Technology');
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

describe('RegistrationForm (P4 registration)', () => {
  it('starts on step 1 with the program from the URL selected', () => {
    renderForm();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Register with Up Skills Hub' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove Frontend Development' })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Frontend Development' })).toBeChecked();
    expect(screen.getByText('3 months · 80,000 RWF / month')).toBeInTheDocument();
    expect(screen.getByText('Duration to be confirmed · Fee to be confirmed')).toBeInTheDocument();
    // No mode is chosen for the applicant.
    const group = screen.getByRole('radiogroup', {
      name: 'How you will follow Frontend Development',
    });
    for (const radio of within(group).getAllByRole('radio')) {
      expect(radio).toHaveAttribute('aria-checked', 'false');
    }
  });

  it('searches programs by name, category or tool and keeps choices', () => {
    renderForm();
    const search = screen.getByRole('searchbox', { name: 'Search programs' });
    fireEvent.change(search, { target: { value: 'python' } });
    expect(screen.getByRole('checkbox', { name: 'Machine Learning' })).toBeInTheDocument();
    fireEvent.change(search, { target: { value: 'data ai' } });
    expect(
      screen.queryByRole('checkbox', { name: 'Frontend Development' }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Machine Learning' }));
    expect(screen.getByRole('button', { name: 'Remove Machine Learning' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove Frontend Development' })).toBeInTheDocument();
  });

  it('does not continue without something to learn', async () => {
    renderForm(vi.fn(), []);
    fireEvent.click(continueButton());
    expect(
      await screen.findByText(
        'Choose at least one program, a language course or the internship track.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2, name: 'About you' })).not.toBeInTheDocument();
  });

  it('asks for onsite or online for each program before continuing', async () => {
    renderForm();
    fireEvent.click(continueButton());
    const group = screen.getByRole('radiogroup', {
      name: 'How you will follow Frontend Development',
    });
    await waitFor(() => expect(group).toHaveAttribute('aria-invalid', 'true'));
    expect(screen.getByText('Choose onsite or online.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2, name: 'About you' })).not.toBeInTheDocument();
    chooseMode('Frontend Development', 'Online');
    await waitFor(() => expect(screen.queryByText('Choose onsite or online.')).toBeNull());
    fireEvent.click(continueButton());
    await screen.findByRole('heading', { level: 2, name: 'About you' });
  });

  it('chooses the mode itself for a program offered one way only', () => {
    renderForm(vi.fn(), ['machine-learning']);
    const group = screen.getByRole('radiogroup', { name: 'How you will follow Machine Learning' });
    expect(within(group).getByRole('radio', { name: 'Online' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  it('asks how to follow the language course once one is chosen', async () => {
    const action = renderForm(vi.fn().mockResolvedValue({ ok: true }), []);
    expect(screen.queryByRole('radiogroup', { name: /French A1/ })).toBeNull();
    chooseOption(screen.getByLabelText(/Language or exam preparation/), 'French A1');
    fireEvent.click(continueButton());
    expect(await screen.findByText('Choose onsite or online.')).toBeInTheDocument();
    chooseMode('French A1', 'Online');
    await completeSteps();
    fireEvent.click(screen.getByRole('button', { name: 'Submit registration' }));
    await screen.findByRole('heading', { name: 'Thank you for registering at Up Skills Hub!' });
    const formData = action.mock.calls[0]![0] as FormData;
    expect(formData.get('languageSlug')).toBe('french-a1');
    expect(formData.get('languageMode')).toBe('ONLINE');
    expect(JSON.parse(formData.get('programs') as string)).toEqual([]);
  });

  it('accepts the internship track instead of a program, with no mode to choose', async () => {
    renderForm(vi.fn(), []);
    fireEvent.click(screen.getByLabelText(/Academic Internship/));
    // SRD 5.1: the internship area is needed first.
    fireEvent.click(continueButton());
    expect(await screen.findByText('Choose your internship area.')).toBeInTheDocument();
    chooseOption(
      screen.getByRole('combobox', { name: /Internship area/ }),
      'Business & Management',
    );
    fireEvent.click(continueButton());
    const heading = await screen.findByRole('heading', { level: 2, name: 'About you' });
    await waitFor(() => expect(heading).toHaveFocus());
  });

  it('submits all four steps and shows the confirmation', async () => {
    const action = renderForm(vi.fn().mockResolvedValue({ ok: true }));
    await completeSteps();
    expect(screen.getByText('Mobile Money: 1329338 (Name: UP SKILLS HUB)')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Submit registration' }));
    const heading = await screen.findByRole('heading', {
      name: 'Thank you for registering at Up Skills Hub!',
    });
    expect(heading).toHaveFocus();
    const formData = action.mock.calls[0]![0] as FormData;
    expect(JSON.parse(formData.get('programs') as string)).toEqual([
      { slug: 'frontend-development', mode: 'ONSITE' },
    ]);
    expect(formData.get('gender')).toBe('FEMALE');
    expect(formData.get('educationLevel')).toBe('UNIVERSITY');
    expect(formData.get('consent')).toBe('true');
    expect(formData.get('feeTerms')).toBe('true');
    expect(formData.get('website')).toBe('');
  });

  it('copies the Mobile Money USSD string, ready to dial', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    renderForm();
    await completeSteps();
    expect(screen.getByText('Dial *182*8*1*1329338#')).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'Copy the payment code *182*8*1*1329338#' }),
    );
    expect(writeText).toHaveBeenCalledWith('*182*8*1*1329338#');
    expect(await screen.findAllByText('Copied')).not.toHaveLength(0);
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
      target: { files: [new File(['X'], 'notes.txt', { type: 'text/plain' })] },
    });
    expect(await screen.findByText('Upload a PNG, JPG or PDF file.')).toBeInTheDocument();
  });

  it('opens with the internship ticked from "Apply for Internship" and asks for the letter', async () => {
    const action = renderForm(vi.fn().mockResolvedValue({ ok: true }), [], {
      initialInternship: true,
    });
    expect(screen.getByRole('checkbox', { name: 'Academic Internship' })).toBeChecked();
    await completeSteps();
    // Step 3 had the letter upload; go back to check it, then forward again.
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    await screen.findByRole('heading', { level: 2, name: 'Education' });
    const letterInput = document.getElementById('recommendationLetter') as HTMLInputElement;
    fireEvent.change(letterInput, {
      target: { files: [new File(['X'], 'letter.docx', { type: 'application/msword' })] },
    });
    expect(await screen.findByText('Upload a PDF file.')).toBeInTheDocument();
    const pdf = new File(['%PDF-1.4'], 'letter.pdf', { type: 'application/pdf' });
    fireEvent.change(letterInput, { target: { files: [pdf] } });
    fireEvent.click(continueButton());
    // The confirmations ticked by completeSteps() are kept.
    await screen.findByRole('heading', { level: 2, name: 'Payment & confirm' });
    fireEvent.click(screen.getByRole('button', { name: 'Submit registration' }));
    await screen.findByRole('heading', { name: 'Thank you for registering at Up Skills Hub!' });
    const formData = action.mock.calls[0]![0] as FormData;
    expect(formData.get('academicInternship')).toBe('true');
    expect(formData.get('internshipTrack')).toBe('ICT');
    expect((formData.get('recommendationLetter') as File).name).toBe('letter.pdf');
  });

  it('does not ask trainees for a recommendation letter', async () => {
    renderForm();
    await completeSteps();
    expect(document.getElementById('recommendationLetter')).toBeNull();
  });

  it('offers every country with search, Rwanda first', async () => {
    renderForm();
    await goToAboutYou();
    const input = screen.getByRole('combobox', { name: /Country/ });
    expect(input).toHaveValue('Rwanda');
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    const options = within(screen.getByRole('listbox', { name: /Country/ })).getAllByRole('option');
    expect(options.length).toBeGreaterThanOrEqual(249);
    expect(options[0]).toHaveTextContent('Rwanda');
    fireEvent.keyDown(input, { key: 'Escape' });
    chooseCountry('keny', 'Kenya');
    expect(input).toHaveValue('Kenya');
    expect(screen.getByText('+254')).toBeInTheDocument();
  });

  it('checks the phone number for the chosen country', async () => {
    renderForm();
    await goToAboutYou();
    fillAboutYou('0712 345 678');
    fireEvent.click(continueButton());
    expect(
      await screen.findByText('Enter a Rwandan mobile number, e.g. 078 123 4567'),
    ).toBeInTheDocument();
    chooseCountry('kenya', 'Kenya');
    await waitFor(() =>
      expect(
        screen.queryByText('Enter a Rwandan mobile number, e.g. 078 123 4567'),
      ).not.toBeInTheDocument(),
    );
    fireEvent.click(continueButton());
    expect(await screen.findByRole('heading', { level: 2, name: 'Education' })).toBeInTheDocument();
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
