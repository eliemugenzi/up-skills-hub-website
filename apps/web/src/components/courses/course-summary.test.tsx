import { fireEvent, screen } from '@testing-library/react';
import { CourseModeProvider } from './course-mode';
import { CourseMobileBar, CourseSummaryCard, type CourseSummaryData } from './course-summary';
import { makeCourse, renderWithIntl } from './test-utils';

function summaryOf(overrides: Parameters<typeof makeCourse>[0] = {}): {
  data: CourseSummaryData;
  modes: ('online' | 'onsite')[];
} {
  const course = makeCourse({
    slug: 'frontend-development',
    schedule: [
      { mode: 'online', days: 'Mon / Wed', time: '18:00–20:00', location: null },
      { mode: 'onsite', days: 'Tue / Thu', time: '09:00–12:00', location: 'Kigali' },
    ],
    ...overrides,
  });
  return { data: course, modes: course.modes };
}

describe('CourseSummaryCard', () => {
  it('shows the fee and schedule for the chosen mode and passes it to the form', () => {
    const { data, modes } = summaryOf();
    renderWithIntl(
      <CourseModeProvider modes={modes}>
        <CourseSummaryCard course={data} phone="+250 700 000 000" />
        <CourseMobileBar course={data} />
      </CourseModeProvider>,
    );
    expect(screen.getAllByText('100,000 RWF')).toHaveLength(2);
    expect(screen.getByText('Mon / Wed · 18:00–20:00')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: 'Onsite' }));
    expect(screen.getAllByText('120,000 RWF')).toHaveLength(2);
    expect(screen.getByText('Tue / Thu · 09:00–12:00')).toBeInTheDocument();
    for (const link of screen.getAllByRole('link', { name: 'Apply Now' })) {
      expect(link).toHaveAttribute('href', '/courses/frontend-development/apply?mode=onsite');
    }
    expect(screen.getByRole('link', { name: '+250 700 000 000' })).toHaveAttribute(
      'href',
      'tel:+250700000000',
    );
  });

  it('hides the outline button without a PDF (FR-CRD-04) and the toggle for one mode', () => {
    const { data } = summaryOf({ modes: ['onsite'], price: { online: null, onsite: 90000 } });
    renderWithIntl(
      <CourseModeProvider modes={['onsite']}>
        <CourseSummaryCard course={data} phone="+250 700 000 000" />
      </CourseModeProvider>,
    );
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Download Course Outline/ })).not.toBeInTheDocument();
    expect(screen.getByText('90,000 RWF')).toBeInTheDocument();
  });

  it('offers the outline download when the Admin uploaded one', () => {
    const { data, modes } = summaryOf({ outlinePdfUrl: '/outline.pdf' });
    renderWithIntl(
      <CourseModeProvider modes={modes}>
        <CourseSummaryCard course={data} phone="+250 700 000 000" />
      </CourseModeProvider>,
    );
    const link = screen.getByRole('link', { name: 'Download Course Outline' });
    expect(link).toHaveAttribute('href', '/outline.pdf');
    expect(link).toHaveAttribute('download');
  });
});
