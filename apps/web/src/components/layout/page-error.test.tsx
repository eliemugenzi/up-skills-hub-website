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
    expect(screen.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute('href', '/');

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(reset).toHaveBeenCalledTimes(1);
  });
});
