import { render, screen } from '@testing-library/react';
import { Alert } from './alert';
import { Avatar } from './avatar';
import { Breadcrumb } from './breadcrumb';
import { Card } from './card';
import { EmptyState } from './empty-state';
import { LinkTabs } from './link-tabs';
import { Media } from './media';
import { Section, SectionHeader } from './section';
import { StepSequence } from './step-sequence';

describe('display primitives', () => {
  it('renders a section header at the requested heading level', () => {
    render(
      <Section>
        <SectionHeader
          level={1}
          overline="Courses"
          title="Learn skills"
          intro="Practical courses"
        />
      </Section>,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Learn skills' })).toBeInTheDocument();
    expect(screen.getByText('Practical courses')).toBeInTheDocument();
  });

  it('renders a card as the requested element', () => {
    render(
      <ul>
        <Card as="li" interactive>
          Item
        </Card>
      </ul>,
    );
    expect(screen.getByRole('listitem')).toHaveClass('hover:shadow-card-hover');
  });

  it('shows a labelled placeholder when a photo is missing', () => {
    render(<Media src={null} alt="Trainees in class" />);
    expect(screen.getByRole('img', { name: 'Trainees in class' })).toBeInTheDocument();
  });

  it('falls back to initials and keeps the name for screen readers', () => {
    render(<Avatar name="Aline Uwase" src={null} />);
    expect(screen.getByText('AU')).toHaveAttribute('aria-hidden');
    expect(screen.getByText('Aline Uwase')).toHaveClass('sr-only');
  });

  it('numbers the steps in order', () => {
    render(
      <StepSequence
        steps={[
          { title: 'Apply', text: 'Send the form' },
          { title: 'Interview', text: 'Talk to a mentor' },
        ]}
      />,
    );
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[1]).toHaveTextContent('2Interview');
  });

  it('marks the current breadcrumb and tab', () => {
    render(
      <>
        <Breadcrumb
          label="Breadcrumb"
          items={[{ label: 'Home', href: '/' }, { label: 'Courses' }]}
        />
        <LinkTabs
          label="Stories"
          items={[
            { label: 'Testimonials', href: '?tab=testimonials', active: true },
            { label: 'Projects', href: '?tab=projects', active: false },
          ]}
        />
      </>,
    );
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(screen.getByText('Courses')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Testimonials' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('link', { name: 'Projects' })).not.toHaveAttribute('aria-current');
  });

  it('announces errors as alerts and other messages as status', () => {
    render(
      <>
        <Alert tone="error" title="Could not send" />
        <Alert tone="success" title="Sent" />
      </>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Could not send');
    expect(screen.getByRole('status')).toHaveTextContent('Sent');
  });

  it('renders an empty state with its action', () => {
    render(
      <EmptyState
        title="No courses"
        description="Try again later"
        action={<a href="#courses">Home</a>}
      />,
    );
    expect(screen.getByText('No courses')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();
  });
});
