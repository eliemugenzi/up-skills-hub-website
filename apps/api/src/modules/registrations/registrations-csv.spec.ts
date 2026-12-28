import { MemberKind, type RegistrationDetail, RegistrationStatus } from '@up-skills-hub/shared';
import { csvCell, registrationsCsv } from './registrations-csv';

describe('registrations CSV export (FR-ADM-07)', () => {
  it('quotes commas, quotes and line breaks', () => {
    expect(csvCell('plain')).toBe('plain');
    expect(csvCell('Kigali, Rwanda')).toBe('"Kigali, Rwanda"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('two\nlines')).toBe('"two\nlines"');
    expect(csvCell(null)).toBe('');
    expect(csvCell(5000)).toBe('5000');
  });

  it('turns would-be formulas into text', () => {
    expect(csvCell('=HYPERLINK("http://evil")')).toBe(`"'=HYPERLINK(""http://evil"")"`);
    expect(csvCell('+250788000123')).toBe("'+250788000123");
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(csvCell('-1')).toBe("'-1");
  });

  it('writes a header and one row per registration, for Excel', () => {
    const csv = registrationsCsv([sample()]);
    expect(csv.startsWith('\uFEFFSubmitted,Status,Track,Full name')).toBe(true);
    const row = csv.split('\r\n')[1];
    expect(row).toBe(
      "2026-12-16T09:42:00.000Z,PAYMENT_RECEIVED,TRAINEE,Aline Uwase,aline@example.com,'+250788000123," +
        'Frontend Development · ONSITE; English B1 · ONLINE,,5000,MTN_MOMO,A84921,2026-12-16',
    );
  });
});

function sample(): RegistrationDetail {
  return {
    id: '00000000-0000-4000-8000-000000000001',
    status: RegistrationStatus.PAYMENT_RECEIVED,
    createdAt: '2026-12-16T09:42:00.000Z',
    fullName: 'Aline Uwase',
    email: 'aline@example.com',
    phone: '+250788000123',
    track: MemberKind.TRAINEE,
    choices: [
      {
        programSlug: 'frontend-development',
        programName: 'Frontend Development',
        optionSlug: null,
        optionLabel: null,
        mode: 'ONSITE',
        fee: 70000,
        paymentFrequency: 'MONTHLY',
      },
      {
        programSlug: 'english',
        programName: 'English',
        optionSlug: 'b1',
        optionLabel: 'English B1',
        mode: 'ONLINE',
        fee: 60000,
        paymentFrequency: 'MONTHLY',
      },
    ],
    memberId: null,
    hasPaymentProof: true,
    gender: 'FEMALE',
    country: 'RW',
    homeAddress: 'Kigali',
    institution: 'University of Rwanda',
    fieldOfStudy: 'Computer Science',
    internshipTrack: null,
    nextMemberId: null,
    trainerPlan: [],
    educationLevel: 'UNIVERSITY',
    hasLaptop: true,
    referralSource: null,
    message: null,
    consentAt: '2026-12-16T09:42:00.000Z',
    files: { paymentProof: { contentType: 'image/jpeg' }, recommendationLetter: null },
    payment: {
      amount: 5000,
      method: 'MTN_MOMO',
      reference: 'A84921',
      paidOn: '2026-12-16',
      recordedAt: '2026-12-16T10:00:00.000Z',
      recordedBy: 'diane',
    },
    internalNotes: null,
  };
}
