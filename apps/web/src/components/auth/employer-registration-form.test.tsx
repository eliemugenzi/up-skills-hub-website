import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { EmployerRegistrationForm } from './employer-registration-form';
import { renderWithAuthMessages } from './test-utils';

const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

function fill() {
  type(/^Company or full name/, 'Imena Digital Ltd');
  type(/^Contact person/, 'Jean Paul Nzabonimpa');
  type(/^Work email/, 'Info@Imena.rw');
  type(/^Phone/, '788 123 456');
  type(/^Short description/, 'We build websites and need frontend help.');
}

const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Submit for approval' }));

describe('EmployerRegistrationForm (A2, FR-AUTH-05)', () => {
  it('requires consent', async () => {
    const action = vi.fn();
    renderWithAuthMessages(<EmployerRegistrationForm action={action} />);
    fill();
    submit();
    expect(await screen.findByText(/Please agree/)).toBeInTheDocument();
    expect(action).not.toHaveBeenCalled();
  });

  it('shows the under-review state with the email', async () => {
    const action = vi.fn().mockResolvedValue({ ok: true });
    renderWithAuthMessages(<EmployerRegistrationForm action={action} />);
    fireEvent.click(screen.getByLabelText(/Individual/));
    fill();
    fireEvent.click(screen.getByRole('checkbox'));
    submit();

    expect(
      await screen.findByRole('heading', { name: 'Thanks! Your request is under review' }),
    ).toBeInTheDocument();
    expect(screen.getByText('info@imena.rw')).toBeInTheDocument();
    expect(action).toHaveBeenCalledWith(
      expect.objectContaining({ accountType: 'INDIVIDUAL', consent: true, email: 'info@imena.rw' }),
    );
  });

  it('puts a taken email on the email field', async () => {
    const action = vi.fn().mockResolvedValue({
      ok: false,
      message: 'An account with this email already exists.',
      field: 'email',
    });
    renderWithAuthMessages(<EmployerRegistrationForm action={action} />);
    fill();
    fireEvent.click(screen.getByRole('checkbox'));
    submit();
    expect(
      await screen.findByText('An account with this email already exists.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/^Work email/)).toHaveAttribute('aria-invalid', 'true');
  });
});
