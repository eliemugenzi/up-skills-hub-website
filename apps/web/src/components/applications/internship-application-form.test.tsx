import { fireEvent, screen } from '@testing-library/react';
import { InternshipApplicationForm } from './internship-application-form';
import { renderWithMessages } from './test-utils';

const tracks = [
  { slug: 'frontend-development', name: 'Frontend Development' },
  { slug: 'graphic-design', name: 'Graphic Design' },
];
const pdf = () => new File(['%PDF-1.4'], 'cv.pdf', { type: 'application/pdf' });

async function toStep3() {
  fireEvent.change(screen.getByLabelText(/Full name/), { target: { value: 'Test Intern' } });
  fireEvent.change(screen.getByLabelText(/Phone number/), { target: { value: '0781234567' } });
  fireEvent.change(screen.getByLabelText(/Email/), { target: { value: 'intern@example.com' } });
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  await screen.findByRole('heading', { name: 'Your studies and track' });
  fireEvent.change(screen.getByLabelText(/^Institution \*/), { target: { value: 'UR' } });
  fireEvent.change(screen.getByLabelText(/Field of study/), { target: { value: 'CS' } });
  fireEvent.click(screen.getByLabelText(/Academic/));
  fireEvent.change(screen.getByLabelText(/Preferred track/), {
    target: { value: 'graphic-design' },
  });
  fireEvent.change(screen.getByLabelText(/Availability start date/), {
    target: { value: '2027-01-12' },
  });
  fireEvent.change(screen.getByLabelText(/Availability end date/), {
    target: { value: '2027-04-12' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  await screen.findByRole('heading', { name: 'Upload your documents' });
}

describe('InternshipApplicationForm', () => {
  it('stays on step 1 until the personal details are valid', async () => {
    renderWithMessages(<InternshipApplicationForm tracks={tracks} action={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText('Enter your full name.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Tell us about yourself' })).toBeInTheDocument();
  });

  it('refuses an end date before the start date', async () => {
    renderWithMessages(<InternshipApplicationForm tracks={tracks} action={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/Full name/), { target: { value: 'Test Intern' } });
    fireEvent.change(screen.getByLabelText(/Phone number/), { target: { value: '0781234567' } });
    fireEvent.change(screen.getByLabelText(/Email/), { target: { value: 'intern@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await screen.findByRole('heading', { name: 'Your studies and track' });
    fireEvent.change(screen.getByLabelText(/^Institution \*/), { target: { value: 'UR' } });
    fireEvent.change(screen.getByLabelText(/Field of study/), { target: { value: 'CS' } });
    fireEvent.click(screen.getByLabelText(/Professional/));
    fireEvent.change(screen.getByLabelText(/Preferred track/), {
      target: { value: 'graphic-design' },
    });
    fireEvent.change(screen.getByLabelText(/Availability start date/), {
      target: { value: '2027-04-12' },
    });
    fireEvent.change(screen.getByLabelText(/Availability end date/), {
      target: { value: '2027-01-12' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(
      await screen.findByText('The end date must be after the start date.'),
    ).toBeInTheDocument();
  });

  it('requires a PDF CV and refuses other file types', async () => {
    const action = vi.fn();
    renderWithMessages(<InternshipApplicationForm tracks={tracks} action={action} />);
    await toStep3();
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Submit application' }));
    expect(await screen.findByText('Upload your CV as a PDF.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Curriculum Vitae/), {
      target: { files: [new File(['x'], 'cv.docx', { type: 'application/msword' })] },
    });
    expect(await screen.findByText('Upload a PDF file.')).toBeInTheDocument();
    expect(action).not.toHaveBeenCalled();
  });

  it('sends the fields and the CV, then shows the confirmation', async () => {
    const action = vi.fn().mockResolvedValue({ ok: true });
    renderWithMessages(<InternshipApplicationForm tracks={tracks} action={action} />);
    await toStep3();
    fireEvent.change(screen.getByLabelText(/Curriculum Vitae/), { target: { files: [pdf()] } });
    expect(await screen.findByText(/cv.pdf ·/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Submit application' }));
    const heading = await screen.findByRole('heading', { name: 'Application received!' });
    expect(heading).toHaveFocus();
    const formData = action.mock.calls[0]?.[0] as FormData;
    expect(formData.get('preferredTrack')).toBe('graphic-design');
    expect(formData.get('consent')).toBe('true');
    expect((formData.get('cv') as File).name).toBe('cv.pdf');
    expect(formData.get('letter')).toBeNull();
  });
});
