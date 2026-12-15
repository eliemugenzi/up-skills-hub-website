import { render, screen } from '@testing-library/react';
import type { Testimonial } from '@up-skills-hub/shared';
import { FeaturedTestimonial } from './featured-testimonial';

const base: Testimonial = {
  id: 't-1',
  type: 'testimonial',
  name: 'Aline Uwase',
  course: 'Frontend Development',
  currentRole: null,
  quote: 'It changed how I learn.',
  photoUrl: null,
  featured: true,
};

describe('FeaturedTestimonial', () => {
  it('shows an initials panel, not an empty image box, when there is no photo', () => {
    render(<FeaturedTestimonial testimonial={base} />);
    expect(screen.getByTestId('featured-initials')).toHaveTextContent('AU');
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('shows the photo with the person’s name as alt text when there is one', () => {
    render(<FeaturedTestimonial testimonial={{ ...base, photoUrl: '/images/aline.jpg' }} />);
    expect(screen.getByRole('img', { name: 'Aline Uwase' })).toBeInTheDocument();
    expect(screen.queryByTestId('featured-initials')).toBeNull();
  });
});
