'use client';

import {
  type AdminSiteContent,
  contactSectionSchema,
  type ContactSectionInput,
  SiteSection,
  SOCIAL_NETWORKS,
  socialSectionSchema,
  type SocialSectionInput,
} from '@up-skills-hub/shared';
import { useTranslations } from 'next-intl';
import { socialNetworkNames } from '@/components/brand/social-icon';
import { TextField } from './form-fields';
import { SectionEditor } from './section-editor';

type Content = AdminSiteContent['content'];
type Published = AdminSiteContent['published'];

/** Contact details shown on Contact Us and in the footer (FR-CNT-01, FR-CNT-03, FR-GLB-05). */
export function ContactForm({ content, published }: { content: Content; published: Published }) {
  const t = useTranslations('AdminSite');
  const { contact } = content;
  const defaults: ContactSectionInput = {
    address: contact.address,
    area: contact.area ?? '',
    email: contact.email,
    phone: contact.phone,
    whatsapp: contact.whatsapp ?? '',
    openingHours: contact.openingHours,
    mapQuery: contact.mapQuery,
  };
  return (
    <SectionEditor
      section={SiteSection.CONTACT}
      title={t('sections.contact')}
      description={t('contact.description')}
      defaults={defaults}
      schema={contactSectionSchema}
      toInput={(values) => values}
      published={published.CONTACT}
    >
      <TextField name="address" label={t('contact.address')} multiline rows={2} maxLength={200} />
      <TextField
        name="area"
        label={t('contact.area')}
        helper={t('contact.areaHelper')}
        maxLength={60}
      />
      <div className="grid gap-md sm:grid-cols-2">
        <TextField name="email" label={t('contact.email')} type="email" inputMode="email" />
        <TextField name="phone" label={t('contact.phone')} type="tel" inputMode="tel" />
      </div>
      <TextField
        name="whatsapp"
        label={t('contact.whatsapp')}
        helper={t('contact.whatsappHelper')}
        required={false}
        type="tel"
        inputMode="tel"
      />
      <TextField name="openingHours" label={t('contact.openingHours')} maxLength={120} />
      <TextField
        name="mapQuery"
        label={t('contact.mapQuery')}
        helper={t('contact.mapQueryHelper')}
        maxLength={200}
      />
    </SectionEditor>
  );
}

/** The social network links in the footer (FR-GLB-05); empty ones are not shown. */
export function SocialForm({ content, published }: { content: Content; published: Published }) {
  const t = useTranslations('AdminSite');
  const links = Object.fromEntries(
    SOCIAL_NETWORKS.map((network) => [
      network,
      content.social.find((link) => link.network === network)?.url ?? '',
    ]),
  ) as SocialSectionInput['links'];
  return (
    <SectionEditor
      section={SiteSection.SOCIAL}
      title={t('sections.social')}
      description={t('social.description')}
      defaults={{ links }}
      schema={socialSectionSchema}
      toInput={(values) => values}
      published={published.SOCIAL}
    >
      {SOCIAL_NETWORKS.map((network) => (
        <TextField
          key={network}
          name={`links.${network}`}
          label={socialNetworkNames[network]}
          required={false}
          type="url"
          inputMode="url"
          placeholder={t('social.placeholder')}
        />
      ))}
    </SectionEditor>
  );
}
