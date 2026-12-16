import type { EnrolmentInfo } from '@up-skills-hub/shared';

/** P2 and P4: registration fee and Mobile Money details (samples from the export). */
export const sampleEnrolmentInfo: EnrolmentInfo = {
  registrationFee: 5000,
  mobileMoney: { code: '1329338', name: 'UP SKILLS HUB' },
  area: 'Remera',
  campus: 'Remera, KG 173 Street',
  office: 'our office in Remera, near Grand Legacy Hotel',
};
