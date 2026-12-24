import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { describe, expect, it, vi } from 'vitest';
import { Select } from './select';
import { chooseOption } from './select-test-utils';

const OPTIONS = (
  <>
    <option value="">All categories</option>
    <option value="SOFTWARE">Software Development</option>
    <option value="CLOUD" disabled>
      Cloud & DevOps
    </option>
    <option value="DATA">AI & Data</option>
  </>
);

const listOf = (control: HTMLElement) =>
  document.getElementById(control.getAttribute('aria-controls')!)!;

describe('Select', () => {
  it('is named by its label and shows the chosen option', () => {
    render(
      <>
        <label htmlFor="category">Category</label>
        <Select id="category" defaultValue="DATA">
          {OPTIONS}
        </Select>
      </>,
    );
    const control = screen.getByRole('combobox', { name: 'Category' });
    expect(control).toHaveTextContent('AI & Data');
    expect(control).toHaveAttribute('aria-expanded', 'false');
    expect(listOf(control)).not.toBeVisible();
  });

  it('opens with the keyboard, skips disabled options and chooses with Enter', () => {
    const onChange = vi.fn();
    render(
      <Select aria-label="Category" onChange={onChange}>
        {OPTIONS}
      </Select>,
    );
    const control = screen.getByRole('combobox', { name: 'Category' });
    fireEvent.keyDown(control, { key: 'ArrowDown' });
    expect(control).toHaveAttribute('aria-expanded', 'true');
    expect(listOf(control)).toBeVisible();
    const active = () => document.getElementById(control.getAttribute('aria-activedescendant')!);
    expect(active()).toHaveTextContent('All categories');
    fireEvent.keyDown(control, { key: 'ArrowDown' });
    fireEvent.keyDown(control, { key: 'ArrowDown' });
    expect(active()).toHaveTextContent('AI & Data');
    fireEvent.keyDown(control, { key: 'Enter' });
    expect(control).toHaveAttribute('aria-expanded', 'false');
    expect(control).toHaveTextContent('AI & Data');
    expect(onChange).toHaveBeenCalledOnce();
    expect(onChange.mock.calls[0]![0].target.value).toBe('DATA');
  });

  it('jumps to an option by typing its first letters, and closes on Escape', () => {
    render(<Select aria-label="Category">{OPTIONS}</Select>);
    const control = screen.getByRole('combobox', { name: 'Category' });
    fireEvent.keyDown(control, { key: 's' });
    expect(control).toHaveAttribute('aria-expanded', 'true');
    expect(
      document.getElementById(control.getAttribute('aria-activedescendant')!),
    ).toHaveTextContent('Software Development');
    fireEvent.keyDown(control, { key: 'Escape' });
    expect(control).toHaveAttribute('aria-expanded', 'false');
    expect(control).toHaveTextContent('All categories');
  });

  it('works with a controlled value', () => {
    function Controlled() {
      const [value, setValue] = useState('SOFTWARE');
      return (
        <>
          <Select aria-label="Category" value={value} onChange={(e) => setValue(e.target.value)}>
            {OPTIONS}
          </Select>
          <output>{value}</output>
        </>
      );
    }
    render(<Controlled />);
    const control = screen.getByRole('combobox', { name: 'Category' });
    chooseOption(control, 'AI & Data');
    expect(screen.getByRole('status')).toHaveTextContent('DATA');
    expect(control).toHaveTextContent('AI & Data');
  });

  it('registers with React Hook Form, including default values and reset()', () => {
    const submitted = vi.fn();
    function Form() {
      const { register, handleSubmit, reset } = useForm({
        defaultValues: { category: 'SOFTWARE' },
      });
      return (
        <form onSubmit={handleSubmit(submitted)}>
          <Select aria-label="Category" {...register('category')}>
            {OPTIONS}
          </Select>
          <button type="button" onClick={() => reset()}>
            Reset
          </button>
          <button type="submit">Save</button>
        </form>
      );
    }
    render(<Form />);
    const control = screen.getByRole('combobox', { name: 'Category' });
    expect(control).toHaveTextContent('Software Development');
    chooseOption(control, 'AI & Data');
    expect(control).toHaveTextContent('AI & Data');
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(control).toHaveTextContent('Software Development');
  });

  it('posts its value with a plain form', () => {
    render(
      <form aria-label="Filters">
        <Select aria-label="Category" name="category" defaultValue="DATA">
          {OPTIONS}
        </Select>
      </form>,
    );
    const form = screen.getByRole('form', { name: 'Filters' }) as HTMLFormElement;
    expect(new FormData(form).get('category')).toBe('DATA');
    chooseOption(screen.getByRole('combobox', { name: 'Category' }), 'Software Development');
    expect(new FormData(form).get('category')).toBe('SOFTWARE');
  });
});
