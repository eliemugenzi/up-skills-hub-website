import { render, screen } from '@testing-library/react';
import { Stepper } from './stepper';

describe('Stepper', () => {
  it('marks done, current and upcoming steps', () => {
    render(
      <Stepper
        steps={['Personal details', 'Studies and track', 'Documents']}
        current={1}
        label="Application progress"
        doneLabel="completed"
      />,
    );
    const list = screen.getByRole('list', { name: 'Application progress' });
    const items = screen.getAllByRole('listitem');
    expect(list).toHaveClass('grid-cols-3');
    expect(items[0]).toHaveTextContent('1. Personal details (completed)');
    expect(items[1]).toHaveAttribute('aria-current', 'step');
    expect(items[2]).not.toHaveAttribute('aria-current');
    expect(items[2]).not.toHaveTextContent('completed');
  });
});
