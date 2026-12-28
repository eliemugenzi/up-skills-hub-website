import { fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import notFound from '../../../messages/en/notfound.json';
import { normalizeSearchText } from '@/components/courses/program-search';
import { type Destination, NotFoundSearch } from './not-found-search';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const make = (href: string, title: string, kind: Destination['kind'], extra = ''): Destination => ({
  href,
  title,
  detail: `${title} detail`,
  kind,
  keywords: normalizeSearchText(`${title} ${extra}`),
});

const DESTINATIONS = [
  make('/courses/backend', 'Backend Development', 'PROGRAM', 'node frontend apis'),
  make('/courses/frontend', 'Frontend Development', 'PROGRAM', 'react'),
  make('/courses/ui', 'UI Design', 'PROGRAM', 'figma frontend'),
  make('/courses/react-native', 'Mobile Apps', 'PROGRAM', 'frontend react native'),
  make('/talent', 'Browse talent', 'MARKETPLACE'),
];

function renderSearch() {
  render(
    <NextIntlClientProvider locale="en" messages={notFound}>
      <NotFoundSearch destinations={DESTINATIONS} />
    </NextIntlClientProvider>,
  );
  return screen.getByRole('searchbox', { name: 'Search programs, internships or talent' });
}

describe('NotFoundSearch', () => {
  it('shows the best three matches, name matches first, with the total count', () => {
    const box = renderSearch();
    expect(screen.queryByRole('list')).toBeNull();

    fireEvent.change(box, { target: { value: 'frontend' } });
    expect(screen.getAllByText('4 matches')[0]).toBeInTheDocument();
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(3);
    expect(links[0]).toHaveAttribute('href', '/courses/frontend');

    fireEvent.submit(box.closest('form')!);
    expect(push).toHaveBeenCalledWith('/courses/frontend');
  });

  it('offers the Programs search when nothing matches', () => {
    const box = renderSearch();
    fireEvent.change(box, { target: { value: 'quantum knitting' } });
    expect(screen.getAllByText('No matches')[0]).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Search all programs' })).toHaveAttribute(
      'href',
      '/courses?q=quantum%20knitting',
    );
    fireEvent.submit(box.closest('form')!);
    expect(push).toHaveBeenLastCalledWith('/courses?q=quantum%20knitting');
  });
});
