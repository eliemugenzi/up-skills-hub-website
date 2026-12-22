import { describeChoice } from './templates';

describe('describeChoice', () => {
  it('names the program, the mode and how the fee is paid', () => {
    expect(
      describeChoice({
        name: 'Web Design',
        mode: 'ONSITE',
        fee: 70000,
        paymentFrequency: 'MONTHLY',
      }),
    ).toBe('Web Design · Onsite · 70,000 RWF per month');
    expect(
      describeChoice({
        name: 'English Exam Preparation',
        mode: 'ONLINE',
        fee: 70000,
        paymentFrequency: 'ONCE',
      }),
    ).toBe('English Exam Preparation · Online · 70,000 RWF paid once');
  });

  it('leaves out what is not known (the internship, an unconfirmed fee)', () => {
    expect(
      describeChoice({
        name: 'Academic Internship & Mentorship Program',
        mode: null,
        fee: null,
        paymentFrequency: null,
      }),
    ).toBe('Academic Internship & Mentorship Program');
  });
});
