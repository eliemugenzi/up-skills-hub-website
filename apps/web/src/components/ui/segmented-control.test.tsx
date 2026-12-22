import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { SegmentedControl } from './segmented-control';

const options = [
  { value: 'online', label: 'Online' },
  { value: 'onsite', label: 'Onsite' },
] as const;

function Harness({ onChange }: { onChange?: (value: string) => void }) {
  const [value, setValue] = useState<'online' | 'onsite'>('online');
  return (
    <SegmentedControl
      label="Study mode"
      options={[...options]}
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange?.(next);
      }}
    />
  );
}

describe('SegmentedControl', () => {
  it('is a labelled radio group with the current value checked', () => {
    render(<Harness />);
    expect(screen.getByRole('radiogroup', { name: 'Study mode' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Online' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'Onsite' })).toHaveAttribute('aria-checked', 'false');
  });

  it('selects an option on click', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Onsite' }));
    expect(onChange).toHaveBeenCalledWith('onsite');
    expect(screen.getByRole('radio', { name: 'Onsite' })).toHaveAttribute('aria-checked', 'true');
  });

  it('keeps only the selected option in the tab order and moves with arrow keys', () => {
    render(<Harness />);
    const online = screen.getByRole('radio', { name: 'Online' });
    const onsite = screen.getByRole('radio', { name: 'Onsite' });
    expect(online).toHaveAttribute('tabindex', '0');
    expect(onsite).toHaveAttribute('tabindex', '-1');

    online.focus();
    fireEvent.keyDown(online, { key: 'ArrowRight' });
    expect(onsite).toHaveAttribute('aria-checked', 'true');
    expect(onsite).toHaveFocus();

    fireEvent.keyDown(onsite, { key: 'ArrowRight' });
    expect(online).toHaveAttribute('aria-checked', 'true');
    expect(online).toHaveFocus();
  });

  it('can start with nothing chosen, keeping the first option reachable by Tab', () => {
    const onChange = vi.fn();
    render(
      <SegmentedControl
        label="Mode"
        options={[
          { value: 'ONSITE', label: 'Onsite' },
          { value: 'ONLINE', label: 'Online' },
        ]}
        value={null}
        onChange={onChange}
        invalid
      />,
    );
    const group = screen.getByRole('radiogroup', { name: 'Mode' });
    expect(group).toHaveAttribute('aria-invalid', 'true');
    const [onsite, online] = screen.getAllByRole('radio');
    expect(onsite).toHaveAttribute('aria-checked', 'false');
    expect(onsite).toHaveAttribute('tabindex', '0');
    expect(online).toHaveAttribute('tabindex', '-1');
    fireEvent.click(online!);
    expect(onChange).toHaveBeenCalledWith('ONLINE');
  });
});
