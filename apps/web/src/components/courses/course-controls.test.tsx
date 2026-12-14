import { act, fireEvent, screen } from '@testing-library/react';
import { CourseFilterChips } from './course-filter-chips';
import { CourseSearch, SEARCH_DEBOUNCE_MS } from './course-search';
import { CourseSortSelect } from './course-sort';
import { renderWithIntl } from './test-utils';

const replace = vi.fn();
let search = '';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
  usePathname: () => '/courses',
  useSearchParams: () => new URLSearchParams(search),
}));

beforeEach(() => {
  replace.mockClear();
  search = '';
});

describe('CourseFilterChips', () => {
  it('marks "All" as pressed when no filter is set', () => {
    renderWithIntl(<CourseFilterChips />);
    const mode = screen.getByRole('group', { name: 'Mode:' });
    expect(mode).toBeInTheDocument();
    const [all] = screen.getAllByRole('button', { name: 'All' });
    expect(all).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Online' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('updates the URL without scrolling and keeps other filters', () => {
    search = 'q=web';
    renderWithIntl(<CourseFilterChips />);
    fireEvent.click(screen.getByRole('button', { name: 'Data' }));
    expect(replace).toHaveBeenCalledWith('/courses?q=web&category=data', { scroll: false });
  });

  it('clears a filter with "All"', () => {
    search = 'mode=online';
    renderWithIntl(<CourseFilterChips />);
    expect(screen.getByRole('button', { name: 'Online' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getAllByRole('button', { name: 'All' })[0]!);
    expect(replace).toHaveBeenCalledWith('/courses', { scroll: false });
  });
});

describe('CourseSearch', () => {
  it('updates ?q= once typing pauses', () => {
    vi.useFakeTimers();
    try {
      renderWithIntl(<CourseSearch />);
      const input = screen.getByRole('searchbox', { name: 'Search courses' });
      fireEvent.change(input, { target: { value: 'rea' } });
      fireEvent.change(input, { target: { value: 'react ' } });
      expect(replace).not.toHaveBeenCalled();
      act(() => {
        vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
      });
      expect(replace).toHaveBeenCalledTimes(1);
      expect(replace).toHaveBeenCalledWith('/courses?q=react', { scroll: false });
    } finally {
      vi.useRealTimers();
    }
  });

  it('submits straight away on Enter and removes an empty search', () => {
    search = 'q=old';
    renderWithIntl(<CourseSearch />);
    const input = screen.getByRole('searchbox', { name: 'Search courses' });
    expect(input).toHaveValue('old');
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.submit(screen.getByRole('search'));
    expect(replace).toHaveBeenCalledWith('/courses', { scroll: false });
  });
});

describe('CourseSortSelect', () => {
  it('shows the sort from the URL and drops the default from it', () => {
    search = 'sort=price-asc';
    renderWithIntl(<CourseSortSelect />);
    const select = screen.getByRole('combobox', { name: 'Sort courses' });
    expect(select).toHaveValue('price-asc');
    fireEvent.change(select, { target: { value: 'featured' } });
    expect(replace).toHaveBeenCalledWith('/courses', { scroll: false });
  });
});
