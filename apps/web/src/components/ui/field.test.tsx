import { render, screen } from '@testing-library/react';
import { describedBy, Field } from './field';
import { Input, Textarea } from './input';
import { Select } from './select';
import { Checkbox, RadioCard } from './checkbox';

describe('Field', () => {
  it('labels the input and links helper and error text to it', () => {
    render(
      <Field
        id="email"
        label="Email"
        required
        helper="We reply within a day"
        error="Enter a valid email"
      >
        <Input
          id="email"
          aria-invalid
          aria-describedby={describedBy('email', { helper: true, error: true })}
        />
      </Field>,
    );
    const input = screen.getByRole('textbox', { name: /email/i });
    expect(input).toHaveAccessibleDescription('We reply within a day Enter a valid email');
    expect(input).toHaveAttribute('aria-invalid', 'true');
  });

  it('marks optional fields instead of required ones', () => {
    render(
      <Field id="phone" label="Phone" optionalLabel="(optional)">
        <Input id="phone" />
      </Field>,
    );
    expect(screen.getByText('(optional)')).toBeInTheDocument();
    expect(screen.queryByText('*')).not.toBeInTheDocument();
  });

  it('omits aria-describedby when there is nothing to describe', () => {
    expect(describedBy('x', {})).toBeUndefined();
    expect(describedBy('x', { error: 'Oops' })).toBe('x-error');
  });
});

describe('form controls', () => {
  it('renders an input with a suffix', () => {
    render(<Input aria-label="Budget" suffix="RWF" />);
    expect(screen.getByRole('textbox', { name: 'Budget' })).toBeInTheDocument();
    expect(screen.getByText('RWF')).toBeInTheDocument();
  });

  it('renders a textarea and a native select', () => {
    render(
      <>
        <Textarea aria-label="Message" />
        <Select aria-label="Mode" defaultValue="online">
          <option value="online">Online</option>
          <option value="onsite">Onsite</option>
        </Select>
      </>,
    );
    expect(screen.getByRole('textbox', { name: 'Message' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Mode' })).toHaveValue('online');
  });

  it('labels checkboxes and radio cards', () => {
    render(
      <>
        <Checkbox id="consent" label="I agree" />
        <RadioCard
          id="mode-online"
          name="mode"
          value="online"
          label="Online"
          description="Evenings"
        />
      </>,
    );
    expect(screen.getByRole('checkbox', { name: 'I agree' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /online/i })).toBeInTheDocument();
  });
});
