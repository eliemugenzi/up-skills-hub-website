import { describe, expect, it } from 'vitest';
import {
  adminDecisionSchema,
  certificateRequestInputSchema,
  trainerDecisionSchema,
  workingDaysBetween,
} from './index.js';

const form = {
  enrolmentId: '3f0f4f3c-6e1b-4a4c-9d7b-2a8f7a1c2b3d',
  recipientName: ' Aline Uwase ',
  startDate: '2026-09-01',
  endDate: '2026-12-01',
  projectName: 'Market site',
  projectDescription: 'A site for vendors.',
  accomplishments: 'Finished every module.',
  projectLink: '',
  liveLink: 'https://example.rw',
  declaration: 'true',
};

describe('certificate request form (FR-CRT-01..06)', () => {
  it('accepts multipart strings and empties optional links', () => {
    const data = certificateRequestInputSchema.parse(form);
    expect(data).toMatchObject({
      recipientName: 'Aline Uwase',
      projectLink: null,
      liveLink: 'https://example.rw',
      declaration: true,
    });
  });

  it('needs the declaration, a later end date and web links', () => {
    const result = certificateRequestInputSchema.safeParse({
      ...form,
      declaration: 'false',
      endDate: '2026-09-01',
      projectLink: 'github.com/me',
    });
    expect(result.success).toBe(false);
    const paths = result.error!.issues.map((issue) => issue.path.join('.'));
    expect(paths).toEqual(expect.arrayContaining(['declaration', 'projectLink']));
  });
});

describe('review decisions (FR-CRT-12, FR-CRT-14)', () => {
  it('needs a note to ask for changes or reject, not to approve', () => {
    expect(trainerDecisionSchema.safeParse({ decision: 'APPROVE' }).success).toBe(true);
    expect(trainerDecisionSchema.safeParse({ decision: 'REJECT', note: ' ' }).success).toBe(false);
    expect(adminDecisionSchema.safeParse({ decision: 'ISSUE' }).success).toBe(true);
    expect(adminDecisionSchema.safeParse({ decision: 'REQUEST_CHANGES' }).success).toBe(false);
  });
});

describe('workingDaysBetween (FR-CRT-17)', () => {
  it('counts Monday to Friday in Kigali', () => {
    // Friday 25 Dec 2026, 21:00 Kigali → Monday 4 Jan 2027.
    const from = new Date('2026-12-25T19:00:00Z');
    expect(workingDaysBetween(from, new Date('2026-12-27T10:00:00Z'))).toBe(0);
    expect(workingDaysBetween(from, new Date('2026-12-28T10:00:00Z'))).toBe(1);
    expect(workingDaysBetween(from, new Date('2027-01-04T10:00:00Z'))).toBe(6);
    // 23:30 UTC on Sunday is already Monday in Kigali.
    expect(workingDaysBetween(from, new Date('2026-12-27T23:30:00Z'))).toBe(1);
  });
});
