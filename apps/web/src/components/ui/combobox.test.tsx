import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { Combobox, type ComboboxOption, filterOptions } from './combobox';
import { Field } from './field';

const countries: ComboboxOption[] = [
  { value: 'RW', label: 'Rwanda' },
  { value: 'CI', label: "Côte d'Ivoire" },
  { value: 'CD', label: 'Democratic Republic of the Congo' },
  { value: 'CG', label: 'Congo' },
  { value: 'KE', label: 'Kenya' },
];

function Country({ onChange = vi.fn() }: { onChange?: (value: string) => void }) {
  const [value, setValue] = useState('RW');
  return (
    <Field id="country" label="Country">
      <Combobox
        id="country"
        options={countries}
        value={value}
        onChange={(next) => {
          setValue(next);
          onChange(next);
        }}
        noResultsText="No country found"
      />
    </Field>
  );
}

describe('filterOptions', () => {
  it('puts labels that start with the text first, ignoring case and accents', () => {
    expect(filterOptions(countries, 'cong').map((o) => o.value)).toEqual(['CG', 'CD']);
    expect(filterOptions(countries, 'COTE').map((o) => o.value)).toEqual(['CI']);
    expect(filterOptions(countries, '').length).toBe(5);
    expect(filterOptions(countries, 'xyz')).toEqual([]);
  });
});

describe('Combobox', () => {
  it('is a labelled combobox showing the chosen option', () => {
    render(<Country />);
    const input = screen.getByRole('combobox', { name: 'Country' });
    expect(input).toHaveValue('Rwanda');
    expect(input).toHaveAttribute('aria-expanded', 'false');
  });

  it('filters as you type and chooses with the keyboard', () => {
    const onChange = vi.fn();
    render(<Country onChange={onChange} />);
    const input = screen.getByRole('combobox', { name: 'Country' });
    fireEvent.change(input, { target: { value: 'ken' } });
    expect(input).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Kenya']);
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith('KE');
    expect(input).toHaveValue('Kenya');
    expect(input).toHaveAttribute('aria-expanded', 'false');
  });

  it('moves through options with the arrow keys and chooses with a click', () => {
    const onChange = vi.fn();
    render(<Country onChange={onChange} />);
    const input = screen.getByRole('combobox', { name: 'Country' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(screen.getByRole('listbox', { name: 'Country' })).toBeVisible();
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input.getAttribute('aria-activedescendant')).toBe(screen.getAllByRole('option')[1]?.id);
    fireEvent.click(screen.getByRole('option', { name: 'Congo' }));
    expect(onChange).toHaveBeenCalledWith('CG');
  });

  it('says when nothing matches, and Escape restores the chosen option', () => {
    render(<Country />);
    const input = screen.getByRole('combobox', { name: 'Country' });
    fireEvent.change(input, { target: { value: 'atlantis' } });
    expect(screen.getByText('No country found')).toBeInTheDocument();
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(input).toHaveValue('Rwanda');
  });

  it('does not keep free text when leaving the field', () => {
    render(<Country />);
    const input = screen.getByRole('combobox', { name: 'Country' });
    fireEvent.change(input, { target: { value: 'Keny' } });
    fireEvent.blur(input);
    expect(input).toHaveValue('Rwanda');
  });
});
