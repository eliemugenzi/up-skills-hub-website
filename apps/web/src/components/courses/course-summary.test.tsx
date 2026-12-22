import { screen } from '@testing-library/react';
import { CourseMobileBar, CourseSummaryCard } from './course-summary';
import { makeCourse, renderWithIntl } from './test-utils';

describe('CourseSummaryCard', () => {
  it('shows the fee per month, estimated total, registration fee and Register', () => {
    const course = makeCourse({ slug: 'frontend-development', fee: 70000 });
    renderWithIntl(
      <>
        <CourseSummaryCard course={course} registrationFee={5000} phone="+250 700 000 000" />
        <CourseMobileBar course={course} />
      </>,
    );
    expect(screen.getByText('70,000 RWF')).toBeInTheDocument();
    expect(screen.getByText('70,000 RWF / month')).toBeInTheDocument();
    expect(screen.getByText('Estimated total')).toBeInTheDocument();
    expect(screen.getByText('210,000 RWF')).toBeInTheDocument();
    expect(screen.getAllByText('3 months').length).toBeGreaterThan(0);
    expect(screen.getByText(/one-time registration fee of 5,000 RWF/)).toBeInTheDocument();
    for (const link of screen.getAllByRole('link', { name: 'Register' })) {
      expect(link).toHaveAttribute('href', '/register?program=frontend-development');
    }
    expect(screen.getByRole('link', { name: '+250 700 000 000' })).toHaveAttribute(
      'href',
      'tel:+250700000000',
    );
  });

  it('hides the outline button without a PDF (FR-CRD-04)', () => {
    renderWithIntl(
      <CourseSummaryCard course={makeCourse()} registrationFee={5000} phone="+250 700 000 000" />,
    );
    expect(screen.queryByRole('link', { name: /Download Course Outline/ })).not.toBeInTheDocument();
  });

  it('shows "to be confirmed" and no total while the fee and duration are unconfirmed (CPA)', () => {
    const course = makeCourse({ fee: null, duration: null });
    renderWithIntl(
      <>
        <CourseSummaryCard course={course} registrationFee={5000} phone="+250 700 000 000" />
        <CourseMobileBar course={course} />
      </>,
    );
    expect(screen.getAllByText('Fee to be confirmed').length).toBe(2);
    expect(screen.getByText('Duration to be confirmed')).toBeInTheDocument();
    expect(screen.queryByText('Estimated total')).not.toBeInTheDocument();
    expect(screen.getByText(/one-time registration fee of 5,000 RWF/)).toBeInTheDocument();
  });

  it('shows an exam preparation as paid once, with weeks and no separate total', () => {
    const course = makeCourse({
      fee: 70000,
      paymentFrequency: 'ONCE',
      duration: { value: 6, unit: 'WEEKS' },
    });
    renderWithIntl(
      <>
        <CourseSummaryCard course={course} registrationFee={5000} phone="+250 700 000 000" />
        <CourseMobileBar course={course} />
      </>,
    );
    expect(screen.getByText('paid once')).toBeInTheDocument();
    expect(screen.getByText('70,000 RWF, paid once')).toBeInTheDocument();
    expect(screen.queryByText('/ month')).not.toBeInTheDocument();
    expect(screen.getAllByText('6 weeks').length).toBeGreaterThan(0);
    expect(screen.queryByText('Estimated total')).not.toBeInTheDocument();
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
