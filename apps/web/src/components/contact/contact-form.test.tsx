import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { vi } from 'vitest';
import common from '../../../messages/en/common.json';
import contact from '../../../messages/en/contact.json';
import { ContactForm } from './contact-form';

function renderForm(action = vi.fn().mockResolvedValue({ ok: true })) {
  render(
    <NextIntlClientProvider locale="en" messages={{ ...common, ...contact }}>
      <ContactForm action={action} />
    </NextIntlClientProvider>,
  );
  return action;
}

const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

function fillValidForm() {
  type(/^Name/, 'Test Person');
  type(/^Email/, 'test@example.com');
  type(/^Subject/, 'Course enquiry');
  type(/^Message/, 'When does the next intake start?');
  fireEvent.click(screen.getByRole('checkbox'));
}

const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Send message' }));

describe('ContactForm', () => {
  it('shows inline errors and does not submit when required fields are empty', async () => {
    const action = renderForm();
    submit();

    expect(await screen.findByText('Enter your name.')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Name/)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(/^Name/)).toHaveAttribute(
      'aria-describedby',
      'contact-fullName-error',
    );
    expect(screen.getByText('Please agree so we can process your details.')).toBeInTheDocument();
    expect(action).not.toHaveBeenCalled();
  });

  it('submits valid input without a phone and shows the success state', async () => {
    const action = renderForm();
    fillValidForm();
    submit();

    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    expect(action.mock.calls[0]![0]).toMatchObject({
      fullName: 'Test Person',
      email: 'test@example.com',
      phone: undefined,
      consent: true,
      website: '',
    });
    const heading = await screen.findByRole('heading', { name: 'Message sent' });
    expect(heading).toHaveFocus();
  });

  it('rejects an invalid optional phone number', async () => {
    const action = renderForm();
    fillValidForm();
    type(/^Phone/, '12345');
    submit();

    expect(await screen.findByText(/Enter a Rwandan mobile number/)).toBeInTheDocument();
    expect(action).not.toHaveBeenCalled();
  });

  it('shows the server error and keeps the form', async () => {
    renderForm(vi.fn().mockResolvedValue({ ok: false, message: 'Could not send.' }));
    fillValidForm();
    submit();

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not send.');
    expect(screen.getByRole('button', { name: 'Send message' })).toBeEnabled();
  });
});
