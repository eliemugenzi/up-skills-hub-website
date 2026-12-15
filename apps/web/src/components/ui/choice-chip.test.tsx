import { fireEvent, render, screen } from '@testing-library/react';
import { ChoiceChip } from './choice-chip';

describe('ChoiceChip', () => {
  it('is a labelled radio that can be chosen', () => {
    render(
      <fieldset>
        <legend>Level</legend>
        <ChoiceChip id="a" name="level" value="a" label="Secondary" />
        <ChoiceChip id="b" name="level" value="b" label="University" />
      </fieldset>,
    );
    const university = screen.getByRole('radio', { name: 'University' });
    fireEvent.click(screen.getByText('University'));
    expect(university).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Secondary' })).not.toBeChecked();
  });
});
