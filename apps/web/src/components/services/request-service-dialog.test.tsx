import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import common from '../../../messages/en/common.json';
import serviceRequest from '../../../messages/en/service-request.json';
import { RequestServiceDialog } from './request-service-dialog';
import { parseBudget, type RequestServiceAction } from './request-service-form';

const replace = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
  usePathname: () => '/services',
}));

// jsdom does not implement the modal methods of <dialog>.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });
});

beforeEach(() => replace.mockClear());

const services = [
  { slug: 'training', name: 'Training' },
  { slug: 'it-support', name: 'IT Support' },
];

function renderDialog(action: RequestServiceAction, selectedSlug = 'it-support') {
  return render(
    <NextIntlClientProvider locale="en" messages={{ ...common, ...serviceRequest }}>
      <RequestServiceDialog services={services} selectedSlug={selectedSlug} action={action} />
    </NextIntlClientProvider>,
  );
}

function fill(label: RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe('RequestServiceDialog', () => {
  it('opens with the chosen service selected', () => {
    renderDialog(vi.fn());
    expect(screen.getByRole('dialog', { name: 'Request a Service' })).toHaveAttribute('open');
    expect(screen.getByLabelText(/^Service/)).toHaveTextContent('IT Support');
  });

  it('shows inline errors and does not submit an empty form', async () => {
    const action = vi.fn();
    renderDialog(action, '');
    fireEvent.click(screen.getByRole('button', { name: 'Send request' }));
    expect(await screen.findByText('Enter your full name.')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Full name/)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Choose a service.')).toBeInTheDocument();
    expect(action).not.toHaveBeenCalled();
  });

  it('sends the request and shows the success state', async () => {
    const action = vi.fn<RequestServiceAction>().mockResolvedValue({ ok: true });
    renderDialog(action);
    fill(/^Full name/, 'Test Person');
    fill(/^Phone/, '078 123 4567');
    fill(/^Email/, 'test@example.com');
    fill(/^Describe what you need/, 'A website for our shop.');
    fill(/^Approximate budget/, '1,200,000');
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Send request' }));

    expect(await screen.findByRole('heading', { name: 'Request sent' })).toHaveFocus();
    expect(action).toHaveBeenCalledWith(
      expect.objectContaining({
        fullName: 'Test Person',
        phone: '0781234567',
        serviceSlug: 'it-support',
        budget: 1200000,
        consent: true,
        website: '',
      }),
    );
    expect(screen.getByText(/about IT Support/)).toBeInTheDocument();
  });

  it('shows the server error and keeps the form', async () => {
    const action = vi.fn<RequestServiceAction>().mockResolvedValue({ ok: false, message: 'Nope' });
    renderDialog(action);
    fill(/^Full name/, 'Test Person');
    fill(/^Phone/, '0781234567');
    fill(/^Email/, 'test@example.com');
    fill(/^Describe what you need/, 'Help');
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Send request' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Nope');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Send request' })).toBeEnabled());
  });

  it('removes the search param when closed', () => {
    renderDialog(vi.fn());
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(replace).toHaveBeenCalledWith('/services', { scroll: false });
  });
});

describe('parseBudget', () => {
  it('reads whole RWF amounts and rejects anything else', () => {
    expect(parseBudget('')).toBeUndefined();
    expect(parseBudget('800 000 RWF')).toBe(800000);
    expect(parseBudget('12.5')).toBeNaN();
  });
});
