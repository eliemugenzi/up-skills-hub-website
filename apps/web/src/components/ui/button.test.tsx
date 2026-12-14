import { render, screen } from '@testing-library/react';
import { Button, ButtonLink } from './button';

describe('Button', () => {
  it('renders a non-submitting button by default', () => {
    render(<Button>Apply Now</Button>);
    const button = screen.getByRole('button', { name: 'Apply Now' });
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveClass('bg-primary', 'h-12', 'focus-ring');
  });

  it('applies the requested variant and lets className override it', () => {
    render(
      <Button variant="secondary" className="h-11">
        View Profile
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'View Profile' });
    expect(button).toHaveClass('border-primary', 'h-11');
    expect(button).not.toHaveClass('h-12');
  });

  it('renders ButtonLink as a link', () => {
    render(
      <ButtonLink href="/courses" variant="accent">
        Hire Our Talent
      </ButtonLink>,
    );
    expect(screen.getByRole('link', { name: 'Hire Our Talent' })).toHaveAttribute(
      'href',
      '/courses',
    );
  });
});

describe('focus ring', () => {
  it('uses the green ring on light backgrounds and the yellow ring on dark ones', () => {
    render(
      <>
        <ButtonLink href="/courses">Light</ButtonLink>
        <ButtonLink href="/talent" surface="dark">
          Dark
        </ButtonLink>
      </>,
    );
    expect(screen.getByRole('link', { name: 'Light' })).toHaveClass('focus-ring');
    const dark = screen.getByRole('link', { name: 'Dark' });
    expect(dark).toHaveClass('focus-ring-on-dark');
    expect(dark).not.toHaveAttribute('surface');
  });
});
