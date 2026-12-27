import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { Switch } from './switch';

function Harness() {
  const [on, setOn] = useState(false);
  return (
    <Switch
      id="public"
      label="Show my profile"
      description="Phone and email stay private."
      checked={on}
      onCheckedChange={setOn}
    />
  );
}

describe('Switch', () => {
  it('is a labelled switch that toggles on and off', () => {
    render(<Harness />);
    const control = screen.getByRole('switch', { name: 'Show my profile' });
    expect(control).toHaveAttribute('aria-checked', 'false');
    expect(control).toHaveAccessibleDescription('Phone and email stay private.');
    fireEvent.click(control);
    expect(control).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByText('Show my profile'));
    expect(control).toHaveAttribute('aria-checked', 'false');
  });
});
