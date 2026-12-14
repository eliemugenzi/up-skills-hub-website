import { render, screen } from '@testing-library/react';
import { Accordion } from './accordion';

const items = [
  { id: 'a', title: 'Do I need experience?', content: 'No, we start from the basics.' },
  { id: 'b', title: 'Can I switch modes?', content: 'Yes, at any time.' },
];

describe('Accordion', () => {
  it('renders each item as a native disclosure with its question as the toggle', () => {
    const { container } = render(<Accordion items={items} />);
    expect(container.querySelectorAll('details')).toHaveLength(2);
    expect(screen.getByText('Do I need experience?').closest('summary')).not.toBeNull();
  });

  it('opens only the items listed in defaultOpen', () => {
    render(<Accordion items={items} defaultOpen={['a']} />);
    expect(screen.getByText('Do I need experience?').closest('details')).toHaveAttribute('open');
    expect(screen.getByText('Can I switch modes?').closest('details')).not.toHaveAttribute('open');
  });
});
