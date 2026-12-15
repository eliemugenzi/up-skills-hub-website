import { render, screen, within } from '@testing-library/react';
import type { Testimonial } from '@up-skills-hub/shared';
import { NextIntlClientProvider } from 'next-intl';
import messages from '../../../messages/en/success-stories.json';
import {
  HOME_TESTIMONIAL_LAYOUTS,
  STORY_TESTIMONIAL_LAYOUTS,
  TestimonialCard,
  type TestimonialLayout,
} from './testimonial-card';

const base: Testimonial = {
  id: 't-1',
  type: 'testimonial',
  name: 'Aline Uwase',
  course: 'Frontend Development',
  currentRole: null,
  quote: 'It changed how I learn.',
  photoUrl: null,
  imageUrl: null,
  cohort: 'Cohort 2026',
  tag: 'Frontend Track',
  featured: true,
};

function renderCard(testimonial: Testimonial, layout?: TestimonialLayout) {
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <TestimonialCard testimonial={testimonial} layout={layout} />
    </NextIntlClientProvider>,
  );
}

describe('TestimonialCard', () => {
  it.each([...STORY_TESTIMONIAL_LAYOUTS, ...HOME_TESTIMONIAL_LAYOUTS])(
    '%s layout puts the quote inside the graphic and the name and program below',
    (layout) => {
      renderCard(base, layout);
      const figure = screen.getByRole('figure');
      expect(within(figure).getByText('“It changed how I learn.”').tagName).toBe('BLOCKQUOTE');
      expect(screen.getByRole('heading', { level: 3, name: 'Aline Uwase' })).toBeInTheDocument();
      expect(screen.getByText('Frontend Development')).toBeInTheDocument();
    },
  );

  it('shows initials, never a stock photo, where a layout shows the person', () => {
    renderCard(base, 'split');
    expect(screen.getByTestId('testimonial-initials')).toHaveTextContent('AU');
    expect(screen.getByText('Frontend Track')).toBeInTheDocument();
  });

  it('shows the cohort chip on the home panels', () => {
    renderCard(base, 'panel-primary');
    expect(screen.getByText('Cohort 2026')).toBeInTheDocument();
    expect(screen.getByText('Up Skills Hub · Graduate')).toBeInTheDocument();
  });

  it('shows the designed graphic, with the quote underneath, when there is one', () => {
    renderCard({ ...base, imageUrl: '/images/aline-testimonial.jpg' });
    expect(
      screen.getByRole('img', { name: 'Testimonial graphic designed by Aline Uwase' }),
    ).toBeInTheDocument();
    expect(screen.getByText('It changed how I learn.').tagName).toBe('BLOCKQUOTE');
    expect(screen.queryByText('Trainee Story')).toBeNull();
  });
});
