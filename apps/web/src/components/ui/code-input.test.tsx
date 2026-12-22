import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { CodeInput } from './code-input';

function Harness({ onComplete }: { onComplete?: (code: string) => void }) {
  const [value, setValue] = useState('');
  return (
    <>
      <label htmlFor="code">6-digit verification code</label>
      <CodeInput id="code" value={value} onChange={setValue} onComplete={onComplete} />
    </>
  );
}

const digitsShown = (container: HTMLElement) =>
  [...container.querySelectorAll('[aria-hidden]')].map((box) => box.textContent).join('');

describe('CodeInput', () => {
  it('is one labelled field the phone can fill from the email', () => {
    render(<Harness />);
    const input = screen.getByLabelText('6-digit verification code');
    expect(input).toHaveAttribute('autocomplete', 'one-time-code');
    expect(input).toHaveAttribute('inputmode', 'numeric');
    expect(input).toHaveAttribute('maxlength', '6');
  });

  it('shows each digit in its own box and keeps only digits', () => {
    const { container } = render(<Harness />);
    fireEvent.change(screen.getByLabelText('6-digit verification code'), {
      target: { value: '4a8 2' },
    });
    expect(screen.getByLabelText('6-digit verification code')).toHaveValue('482');
    expect(digitsShown(container)).toBe('482');
  });

  it('takes a pasted code and reports it once complete', () => {
    const onComplete = vi.fn();
    const { container } = render(<Harness onComplete={onComplete} />);
    fireEvent.change(screen.getByLabelText('6-digit verification code'), {
      target: { value: '482 913' },
    });
    expect(digitsShown(container)).toBe('482913');
    expect(onComplete).toHaveBeenCalledExactlyOnceWith('482913');
  });

  it('marks every box when the code is wrong', () => {
    const { container } = render(
      <CodeInput value="111111" onChange={() => undefined} aria-invalid />,
    );
    const boxes = container.querySelectorAll('[aria-hidden]');
    expect([...boxes].every((box) => box.className.includes('border-error'))).toBe(true);
  });
});
