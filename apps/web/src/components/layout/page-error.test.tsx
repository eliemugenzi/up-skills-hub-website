import { fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import errors from '../../../messages/en/errors.json';
import { PageError } from './page-error';

const refresh = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));

describe('PageError', () => {
  it('explains the problem and retries by re-rendering the page', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const reset = vi.fn();
    render(
      <NextIntlClientProvider locale="en" messages={errors}>
        <PageError error={new Error('API down')} reset={reset} />
      </NextIntlClientProvider>,
    );

    expect(
      screen.getByRole('heading', { level: 1, name: "This page couldn't load" }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Go to Home' })).toHaveAttribute('href', '/');

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(reset).toHaveBeenCalledTimes(1);
    // A browser-side error has no digest, so there is no reference to quote.
    expect(screen.queryByRole('button', { name: /Ref ERR-/ })).toBeNull();
  });

  it('shows the server error reference and copies it', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    render(
      <NextIntlClientProvider locale="en" messages={errors}>
        <PageError
          error={Object.assign(new Error('API down'), { digest: '2712' })}
          reset={vi.fn()}
        />
      </NextIntlClientProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Ref ERR-2712/ }));
    expect(writeText).toHaveBeenCalledWith('ERR-2712');
    expect(await screen.findByText('Copied', { selector: '[aria-live]' })).toBeInTheDocument();
  });
});
