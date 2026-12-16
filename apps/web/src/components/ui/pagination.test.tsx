import { render, screen, within } from '@testing-library/react';
import { Pagination, pageItems } from './pagination';

const labels = {
  nav: 'Program pages',
  previous: 'Previous',
  next: 'Next',
  page: (page: number) => `Page ${page}`,
  pageOf: (page: number, count: number) => `Page ${page} of ${count}`,
};

describe('pageItems', () => {
  it('lists every page up to seven', () => {
    expect(pageItems(2, 4)).toEqual([1, 2, 3, 4]);
  });
  it('shortens long ranges around the current page', () => {
    expect(pageItems(1, 12)).toEqual([1, 2, null, 12]);
    expect(pageItems(6, 12)).toEqual([1, null, 5, 6, 7, null, 12]);
    expect(pageItems(12, 12)).toEqual([1, null, 11, 12]);
  });
});

describe('Pagination', () => {
  it('links every page, marks the current one, and disables Previous on page 1', () => {
    render(<Pagination page={1} pageCount={4} hrefFor={(p) => `/x?page=${p}`} labels={labels} />);
    const nav = screen.getByRole('navigation', { name: 'Program pages' });
    expect(within(nav).getByRole('link', { name: 'Page 1' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(nav).getByRole('link', { name: 'Page 3' })).toHaveAttribute('href', '/x?page=3');
    expect(within(nav).queryByRole('link', { name: 'Previous' })).toBeNull();
    expect(within(nav).getByText('Previous').closest('[aria-disabled]')).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Next' })).toHaveAttribute('href', '/x?page=2');
    expect(within(nav).getByText('Page 1 of 4')).toBeInTheDocument();
  });

  it('renders nothing for a single page', () => {
    const { container } = render(
      <Pagination page={1} pageCount={1} hrefFor={(p) => `/x?page=${p}`} labels={labels} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
