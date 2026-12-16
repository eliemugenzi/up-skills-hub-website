import type { Partner } from '@up-skills-hub/shared';

/**
 * Up Skills Hub's partners. Logos cropped from the client's screenshot of
 * their current site (December 2026); replace them with the original files
 * when the partners send them (the screenshot copies are about 340px wide,
 * and APAER's is cut off at the bottom).
 * TODO: the names of `partner-r` and `partner-sc` are not known yet.
 */
export const samplePartners: Partner[] = [
  {
    id: 'tsinda-media',
    name: 'Tsinda Media',
    logoUrl: '/partners/tsinda-media.png',
    websiteUrl: null,
  },
  {
    id: 'golden-technology',
    name: 'Golden Technology',
    logoUrl: '/partners/golden-technology.png',
    websiteUrl: null,
  },
  { id: 'partner-r', name: 'Partner R', logoUrl: '/partners/partner-r.png', websiteUrl: null },
  {
    id: 'nursebridge',
    name: 'NurseBridge Healthcare Academy',
    logoUrl: '/partners/nursebridge.png',
    websiteUrl: null,
  },
  {
    id: 'chris-official',
    name: 'Chris Official Trading Community',
    logoUrl: '/partners/chris-official.png',
    websiteUrl: null,
  },
  { id: 'partner-sc', name: 'Partner SC', logoUrl: '/partners/partner-sc.png', websiteUrl: null },
  {
    id: 'auca',
    name: 'Adventist University of Central Africa (AUCA)',
    logoUrl: '/partners/auca.png',
    websiteUrl: null,
  },
  {
    id: 'apaer-rusororo',
    name: 'APAER Rusororo Institute',
    logoUrl: '/partners/apaer-rusororo.png',
    websiteUrl: null,
  },
];
