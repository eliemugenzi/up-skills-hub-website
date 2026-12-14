import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ContactDetails } from '@/components/contact/contact-details';
import { ContactForm } from '@/components/contact/contact-form';
import { ContactMap } from '@/components/contact/contact-map';
import { WhatsAppButton } from '@/components/contact/whatsapp-button';
import { Card } from '@/components/ui/card';
import { Section, SectionHeader } from '@/components/ui/section';
import { getSiteContent } from '@/lib/data/content';
import { sendContactMessage } from './actions';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Contact.meta');
  return { title: t('title'), description: t('description') };
}

/** P11 Contact (FR-CNT-01–03): contact details beside the form, then the map. */
export default async function ContactPage() {
  const [t, content] = await Promise.all([getTranslations('Contact.header'), getSiteContent()]);
  const { contact, social } = content;

  return (
    <>
      <Section tone="alt" containerClassName="flex flex-col gap-3xl">
        <SectionHeader level={1} overline={t('overline')} title={t('title')} intro={t('intro')} />
        <div className="grid grid-cols-1 items-start gap-2xl lg:grid-cols-12">
          <div className="lg:col-span-5">
            <ContactDetails contact={contact} social={social} />
          </div>
          <Card className="p-xl sm:p-2xl lg:col-span-7">
            <ContactForm action={sendContactMessage} />
          </Card>
        </div>
      </Section>
      <ContactMap contact={contact} />
      {contact.whatsapp ? <WhatsAppButton number={contact.whatsapp} /> : null}
    </>
  );
}
