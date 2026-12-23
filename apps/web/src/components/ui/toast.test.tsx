import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider, useToast } from './toast';

function Trigger({ text, tone }: { text: string; tone?: 'success' | 'error' }) {
  const toast = useToast();
  return (
    <button type="button" onClick={() => toast(text, tone)}>
      show
    </button>
  );
}

afterEach(() => vi.useRealTimers());

describe('Toast', () => {
  it('announces a success in the live region and hides it after a while', () => {
    vi.useFakeTimers();
    render(
      <ToastProvider closeLabel="Close">
        <Trigger text="Saved." />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'show' }));
    expect(screen.getByRole('status').textContent).toContain('Saved.');
    act(() => vi.advanceTimersByTime(8000));
    expect(screen.queryByText('Saved.')).toBeNull();
  });

  it('keeps an error until it is closed', () => {
    vi.useFakeTimers();
    render(
      <ToastProvider closeLabel="Close">
        <Trigger text="It failed." tone="error" />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'show' }));
    act(() => vi.advanceTimersByTime(20_000));
    expect(screen.getByText('It failed.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByText('It failed.')).toBeNull();
  });
});
