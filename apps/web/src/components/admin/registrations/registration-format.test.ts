import { MemberKind, RegistrationStatus } from '@up-skills-hub/shared';
import { describe, expect, it } from 'vitest';
import {
  choicesSummary,
  kigaliToday,
  registrationsHref,
  statusFromUrl,
  submittedWhen,
  trackFromUrl,
} from './registration-format';

describe('registration helpers (Ad7)', () => {
  it('keeps statuses and tracks readable in the URL', () => {
    expect(statusFromUrl('payment-received')).toBe(RegistrationStatus.PAYMENT_RECEIVED);
    expect(statusFromUrl(undefined)).toBe(RegistrationStatus.NEW);
    expect(statusFromUrl('nonsense')).toBe(RegistrationStatus.NEW);
    expect(trackFromUrl('internship')).toBe(MemberKind.INTERN);
    expect(trackFromUrl('TRAINEE')).toBeNull();
    expect(
      registrationsHref(
        { status: RegistrationStatus.ACCOUNT_CREATED, track: MemberKind.TRAINEE, q: 'aline' },
        'abc',
      ),
    ).toBe('/admin/registrations?status=account-created&track=training&q=aline&id=abc');
    expect(registrationsHref({ status: RegistrationStatus.NEW, track: null, q: '' })).toBe(
      '/admin/registrations',
    );
  });

  it('joins the choices the way the design shows them', () => {
    expect(
      choicesSummary([
        { programName: 'Frontend Development', optionLabel: null },
        { programName: 'English & French A1–A2', optionLabel: 'English B1' },
      ]),
    ).toBe('Frontend Development + English B1');
  });

  it('says today, yesterday or the date, in Kigali time', () => {
    // 22:30 UTC on 16 Dec is 00:30 on 17 Dec in Kigali.
    const now = new Date('2026-12-16T22:30:00Z');
    expect(submittedWhen('2026-12-16T22:10:00Z', now)).toEqual({
      day: 'today',
      time: '00:10',
      date: '',
    });
    expect(submittedWhen('2026-12-16T07:42:00Z', now)).toEqual({
      day: 'yesterday',
      time: '09:42',
      date: '',
    });
    expect(submittedWhen('2026-12-14T09:05:00Z', now)).toEqual({
      day: 'date',
      time: '11:05',
      date: '14 Dec',
    });
    expect(kigaliToday(now)).toBe('2026-12-17');
  });
});
