import { render, screen, within } from '@testing-library/react';
import type { LeadershipTestimonial as LeadershipData, Testimonial } from '@up-skills-hub/shared';
import { NextIntlClientProvider } from 'next-intl';
import { type ReactElement } from 'react';
import messages from '../../../messages/en/success-stories.json';
import { LeadershipTestimonial } from './leadership-testimonial';
import { TestimonialList, testimonialShape } from './testimonial-list';

function make(i: number): Testimonial {
  return {
    id: `t-${i}`,
    type: 'testimonial',
    name: `Trainee ${i}`,
    course: `Course ${i}`,
    currentRole: null,
    quote: `Quote ${i}.`,
    photoUrl: null,
    imageUrl: null,
    tag: null,
    featured: false,
  };
}

const withMessages = (ui: ReactElement) =>
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      {ui}
    </NextIntlClientProvider>,
  );

describe('TestimonialList', () => {
  it('mixes card shapes so neighbouring testimonials never look the same', () => {
    const shapes = Array.from({ length: 6 }, (_, i) => testimonialShape(i));
    expect(shapes).toEqual(['wide', 'quote', 'graphic', 'quote', 'graphic', 'wide']);
    shapes.slice(1).forEach((shape, i) => expect(shape).not.toBe(shapes[i]));
  });

  it('renders every testimonial with its name, program and quote, the wide card over two columns', () => {
    withMessages(
      <TestimonialList
        testimonials={[make(1), make(2), make(3), make(4), make(5)]}
        empty={{ title: 'None', text: 'None yet' }}
      />,
    );
    const items = screen.getAllByRole('listitem');
    expect(items.map((item) => item.dataset.shape)).toEqual([
      'wide',
      'quote',
      'graphic',
      'quote',
      'graphic',
    ]);
    expect(items[0]).toHaveClass('sm:col-span-2');
    items.forEach((item, i) => {
      expect(
        within(item).getByRole('heading', { level: 3, name: `Trainee ${i + 1}` }),
      ).toBeVisible();
      expect(within(item).getAllByText(`Course ${i + 1}`).length).toBeGreaterThan(0);
      expect(within(item).getByText(`“Quote ${i + 1}.”`).tagName).toBe('BLOCKQUOTE');
    });
  });

  it('shows the empty state when there are no testimonials', () => {
    withMessages(<TestimonialList testimonials={[]} empty={{ title: 'None', text: 'None yet' }} />);
    expect(screen.getByText('None yet')).toBeInTheDocument();
  });
});

describe('LeadershipTestimonial', () => {
  const ceo: LeadershipData = {
    id: 'ceo',
    name: 'Test Leader',
    role: 'Founder & CEO, Up Skills Hub',
    quote: 'Welcome.',
    photoUrl: null,
  };

  it('shows the CEO message with name and role, and initials instead of a stock photo', () => {
    withMessages(<LeadershipTestimonial testimonial={ceo} />);
    const figure = screen.getByRole('figure', { name: 'A word from our CEO' });
    expect(within(figure).getByText('“Welcome.”').tagName).toBe('BLOCKQUOTE');
    expect(within(figure).getAllByText('Test Leader').length).toBeGreaterThan(0);
    expect(within(figure).getByText('Founder & CEO, Up Skills Hub')).toBeInTheDocument();
    expect(within(figure).getByText('TL')).toBeInTheDocument();
    expect(within(figure).queryByRole('img')).toBeNull();
  });
});
