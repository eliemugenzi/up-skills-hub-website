import { act, fireEvent, screen } from '@testing-library/react';
import { CourseCategoryTabs } from './course-category-tabs';
import { CourseSearch, SEARCH_DEBOUNCE_MS } from './course-search';
import { CourseSortSelect } from './course-sort';
import { renderWithIntl } from './test-utils';
import { chooseOption } from '@/components/ui/select-test-utils';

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

describe('CourseCategoryTabs', () => {
  it('marks "All" as pressed when no category is set', () => {
    renderWithIntl(<CourseCategoryTabs />);
    expect(screen.getByRole('group', { name: 'Program categories' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'AI & Data' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('updates the URL without scrolling and keeps the search', () => {
    search = 'q=web';
    renderWithIntl(<CourseCategoryTabs />);
    fireEvent.click(screen.getByRole('button', { name: 'AI & Data' }));
    expect(replace).toHaveBeenCalledWith('/courses?q=web&category=ai-data', { scroll: false });
  });

  it('goes back to the first page when the category changes', () => {
    search = 'q=web&page=3';
    renderWithIntl(<CourseCategoryTabs />);
    fireEvent.click(screen.getByRole('button', { name: 'AI & Data' }));
    expect(replace).toHaveBeenCalledWith('/courses?q=web&category=ai-data', { scroll: false });
  });

  it('shows each tab’s count without changing its name', () => {
    renderWithIntl(<CourseCategoryTabs counts={{ all: 42, AI_DATA: 5 }} />);
    const tab = screen.getByRole('button', { name: 'AI & Data' });
    expect(tab).toHaveTextContent('AI & Data5');
    expect(screen.getByRole('button', { name: 'All' })).toHaveTextContent('All42');
  });

  it('clears the category with "All"', () => {
    search = 'category=cybersecurity';
    renderWithIntl(<CourseCategoryTabs />);
    expect(screen.getByRole('button', { name: 'Cybersecurity' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: 'All' }));
    expect(replace).toHaveBeenCalledWith('/courses', { scroll: false });
  });
});

describe('CourseSearch', () => {
  it('updates ?q= once typing pauses', () => {
    vi.useFakeTimers();
    try {
      renderWithIntl(<CourseSearch />);
      const input = screen.getByRole('searchbox', { name: 'Search programs' });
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
    const input = screen.getByRole('searchbox', { name: 'Search programs' });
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
    const select = screen.getByRole('combobox', { name: 'Sort programs' });
    expect(select).toHaveTextContent('Fee: Low to High');
    chooseOption(select, /featured/i);
    expect(replace).toHaveBeenCalledWith('/courses', { scroll: false });
  });
});
