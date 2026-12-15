import { screen } from '@testing-library/react';
import { CourseMobileBar, CourseSummaryCard, totalEstimate } from './course-summary';
import { makeCourse, renderWithIntl } from './test-utils';

describe('CourseSummaryCard', () => {
  it('shows the fee per month, total estimate, registration fee and Register', () => {
    const course = makeCourse({ slug: 'frontend-development', monthlyFee: 70000 });
    renderWithIntl(
      <>
        <CourseSummaryCard course={course} registrationFee={5000} phone="+250 700 000 000" />
        <CourseMobileBar course={course} />
      </>,
    );
    expect(screen.getByText('70,000 RWF')).toBeInTheDocument();
    expect(screen.getByText('70,000 RWF / month')).toBeInTheDocument();
    expect(screen.getByText('210,000 RWF')).toBeInTheDocument();
    expect(screen.getByText(/one-time registration fee of 5,000 RWF/)).toBeInTheDocument();
    for (const link of screen.getAllByRole('link', { name: 'Register' })) {
      expect(link).toHaveAttribute('href', '/courses/frontend-development/apply');
    }
    expect(screen.getByRole('link', { name: '+250 700 000 000' })).toHaveAttribute(
      'href',
      'tel:+250700000000',
    );
  });

  it('hides the outline button without a PDF (FR-CRD-04) and handles a fee on request', () => {
    const course = makeCourse({ monthlyFee: null });
    renderWithIntl(
      <CourseSummaryCard course={course} registrationFee={5000} phone="+250 700 000 000" />,
    );
    expect(screen.queryByRole('link', { name: /Download Course Outline/ })).not.toBeInTheDocument();
    expect(screen.getByText('Fee on request')).toBeInTheDocument();
    expect(screen.queryByText('Total estimate')).not.toBeInTheDocument();
  });

  it('offers the outline download when the Admin uploaded one', () => {
    const course = makeCourse({ outlinePdfUrl: '/outline.pdf' });
    renderWithIntl(
      <CourseSummaryCard course={course} registrationFee={5000} phone="+250 700 000 000" />,
    );
    const link = screen.getByRole('link', { name: 'Download Course Outline' });
    expect(link).toHaveAttribute('href', '/outline.pdf');
    expect(link).toHaveAttribute('download');
  });
});

describe('totalEstimate', () => {
  it('rounds part months to whole francs', () => {
    expect(totalEstimate({ monthlyFee: 70000, durationMonths: 1.5 })).toBe(105000);
    expect(totalEstimate({ monthlyFee: null, durationMonths: 3 })).toBeNull();
  });
});
