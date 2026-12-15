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
      <ButtonLink href="/courses" variant="hire">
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
  it('uses the blue ring on light backgrounds and the light-teal ring on dark ones', () => {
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

describe('on dark surfaces', () => {
  it('outlines filled buttons in cream so they stand out from the dark green', () => {
    render(
      <>
        <ButtonLink href="/courses" surface="dark">
          Join Training
        </ButtonLink>
        <ButtonLink href="/talent" variant="hire" surface="dark">
          Hire Our Talent
        </ButtonLink>
        <ButtonLink href="/talent" variant="hire">
          Hire Talent
        </ButtonLink>
      </>,
    );
    expect(screen.getByRole('link', { name: 'Join Training' })).toHaveClass(
      'border-on-surface-inverse',
    );
    expect(screen.getByRole('link', { name: 'Hire Our Talent' })).toHaveClass(
      'border-on-surface-inverse',
    );
    expect(screen.getByRole('link', { name: 'Hire Talent' })).not.toHaveClass(
      'border-on-surface-inverse',
    );
  });
});
