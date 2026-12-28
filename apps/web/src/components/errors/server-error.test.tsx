import { fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import errors from '../../../messages/en/errors.json';
import { ServerError } from './server-error';

const refresh = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));
const GET = vi.fn();
vi.mock('@/lib/api/client', () => ({ api: { GET: (...args: unknown[]) => GET(...args) } }));

const contact = (whatsapp: string | null) => ({
  data: {
    content: { contact: { phone: '+250 700 000 001', whatsapp, address: 'Remera, Kigali' } },
  },
});

function renderError(digest?: string, fullPage = false) {
  const reset = vi.fn();
  render(
    <NextIntlClientProvider locale="en" messages={errors}>
      <ServerError
        error={Object.assign(new Error('API down'), { digest })}
        reset={reset}
        fullPage={fullPage}
      />
    </NextIntlClientProvider>,
  );
  return reset;
}

describe('ServerError', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    GET.mockReset();
  });

  it('shows the reference, retries, and offers WhatsApp from the contact details', async () => {
    GET.mockResolvedValue(contact('+250 700 000 002'));
    const reset = renderError('2712', true);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Something went wrong on our side' }),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: /Ref ERR-2712/ })).toBeVisible();
    expect(screen.getByText('HTTP 500')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(refresh).toHaveBeenCalled();
    expect(reset).toHaveBeenCalled();

    const whatsapp = await screen.findByRole('link', { name: '+250 700 000 002' });
    expect(whatsapp).toHaveAttribute('href', 'https://wa.me/250700000002');
    expect(screen.getByText('Remera, Kigali')).toBeVisible();
  });

  it('falls back to a call without a WhatsApp number, and hides the reference without a digest', async () => {
    GET.mockResolvedValue(contact(null));
    renderError();

    expect(screen.queryByRole('button', { name: /Ref ERR-/ })).toBeNull();
    expect(await screen.findByRole('link', { name: '+250 700 000 001' })).toHaveAttribute(
      'href',
      'tel:+250700000001',
    );
    expect(screen.getByText(/Still stuck\? Call/)).toBeVisible();
  });
});
