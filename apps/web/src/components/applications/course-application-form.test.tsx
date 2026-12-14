import { fireEvent, screen, waitFor } from '@testing-library/react';
import { CourseApplicationForm, type ApplicationCourse } from './course-application-form';
import { renderWithMessages } from './test-utils';

const course: ApplicationCourse = {
  slug: 'frontend-development',
  name: 'Frontend Development',
  duration: '3 months',
  modes: ['online', 'onsite'],
  price: { online: 120000, onsite: 150000 },
  schedule: [
    { mode: 'online', days: 'Mon / Wed / Fri', time: '18:00–20:00', location: null },
    { mode: 'onsite', days: 'Tue / Thu', time: '09:00–12:00', location: 'Kigali' },
  ],
};

function fillValid() {
  fireEvent.change(screen.getByLabelText(/Full name/), { target: { value: 'Test Applicant' } });
  fireEvent.change(screen.getByLabelText(/Phone number/), { target: { value: '0781234567' } });
  fireEvent.change(screen.getByLabelText(/Email/), { target: { value: 'test@example.com' } });
  fireEvent.click(screen.getByLabelText(/Onsite/));
  fireEvent.change(screen.getByLabelText(/Preferred start date/), {
    target: { value: '2027-01-12' },
  });
  fireEvent.change(screen.getByLabelText(/Education level/), { target: { value: 'university' } });
  fireEvent.click(screen.getByRole('checkbox'));
}

describe('CourseApplicationForm', () => {
  it('shows the course, its modes and fees', () => {
    renderWithMessages(<CourseApplicationForm course={course} action={vi.fn()} />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Apply for Frontend Development' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Fee: 120,000 RWF')).toBeInTheDocument();
    expect(screen.getByText('Fee: 150,000 RWF')).toBeInTheDocument();
  });

  it('shows inline errors and does not submit an empty form', async () => {
    const action = vi.fn();
    renderWithMessages(<CourseApplicationForm course={course} action={action} />);
    fireEvent.click(screen.getByRole('button', { name: 'Submit application' }));
    expect(await screen.findByText('Enter your full name.')).toBeInTheDocument();
    expect(screen.getByText('Choose online or onsite.')).toBeInTheDocument();
    expect(screen.getByText('Please agree so we can process your details.')).toBeInTheDocument();
    expect(screen.getByLabelText(/Full name/)).toHaveAttribute('aria-invalid', 'true');
    expect(action).not.toHaveBeenCalled();
  });

  it('submits valid data and replaces the form with the confirmation', async () => {
    const action = vi.fn().mockResolvedValue({ ok: true });
    renderWithMessages(<CourseApplicationForm course={course} action={action} />);
    fillValid();
    fireEvent.click(screen.getByRole('button', { name: 'Submit application' }));
    const heading = await screen.findByRole('heading', { name: 'Application received!' });
    expect(heading).toHaveFocus();
    expect(screen.getByText(/test@example.com/)).toBeInTheDocument();
    expect(action).toHaveBeenCalledWith(
      expect.objectContaining({
        courseSlug: 'frontend-development',
        mode: 'onsite',
        phone: '0781234567',
        consent: true,
        website: '',
      }),
    );
  });

  it('shows an error alert when sending fails', async () => {
    const action = vi.fn().mockResolvedValue({ ok: false, reason: 'failed' });
    renderWithMessages(<CourseApplicationForm course={course} action={action} />);
    fillValid();
    fireEvent.click(screen.getByRole('button', { name: 'Submit application' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(/Something went wrong/),
    );
  });
});
