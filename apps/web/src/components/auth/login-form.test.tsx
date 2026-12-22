import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LoginForm } from './login-form';
import { renderWithAuthMessages } from './test-utils';

vi.mock('next/navigation', () => ({ unstable_rethrow: () => undefined }));

const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Log in' }));

describe('LoginForm (A1)', () => {
  it('checks the Trainee ID format before calling the server', async () => {
    const action = vi.fn();
    renderWithAuthMessages(<LoginForm as="TRAINEE" action={action} />);
    type(/Trainee or Intern ID/, 'jane');
    type(/^Password/, 'secret');
    submit();
    expect(await screen.findByText(/Enter your ID as it appears/)).toBeInTheDocument();
    expect(action).not.toHaveBeenCalled();
  });

  it('sends the trainee credentials and shows the attempts left', async () => {
    const action = vi.fn().mockResolvedValue({
      ok: false,
      message: 'Trainee or Intern ID or password is incorrect. 4 attempts left.',
    });
    renderWithAuthMessages(<LoginForm as="TRAINEE" action={action} next="/trainee" />);
    type(/Trainee or Intern ID/, 'USH-2026-0042');
    type(/^Password/, 'wrong-one');
    fireEvent.click(screen.getByLabelText('Remember me'));
    submit();

    expect(await screen.findByRole('alert')).toHaveTextContent('4 attempts left.');
    expect(action).toHaveBeenCalledWith(
      { memberId: 'USH-2026-0042', password: 'wrong-one', remember: true },
      '/trainee',
    );
  });

  it('asks employers for their email and links to the employer reset form', async () => {
    const action = vi.fn().mockResolvedValue({ ok: false, message: 'nope' });
    renderWithAuthMessages(<LoginForm as="EMPLOYER" action={action} />);
    expect(screen.getByRole('link', { name: 'Forgot password?' })).toHaveAttribute(
      'href',
      '/forgot-password?as=employer',
    );
    type(/^Email/, 'HR@Example.com');
    type(/^Password/, 'Kigali2026');
    submit();
    await waitFor(() =>
      expect(action).toHaveBeenCalledWith(
        expect.objectContaining({ email: 'hr@example.com', password: 'Kigali2026' }),
        undefined,
      ),
    );
  });
});
