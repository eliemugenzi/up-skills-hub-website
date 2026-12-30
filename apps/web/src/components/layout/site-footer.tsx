import { formatPhone } from '@up-skills-hub/shared';
import { Mail, MapPin, Phone } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Logo } from '@/components/brand/logo';
import { SocialIcon, socialNetworkNames } from '@/components/brand/social-icon';
import { Container } from '@/components/ui/section';
import { mapEmbedUrl, telHref } from '@/lib/contact';
import { getSiteContent, listProgramsIfAvailable } from '@/lib/data/content';

/** The footer links to the first programs of the guide. */
const FOOTER_PROGRAM_COUNT = 5;

const linkClasses =
  'rounded-sm text-body-sm text-outline hover:text-on-surface-inverse focus-ring-on-dark';

/**
 * Footer on every public page (FR-GLB-05, DESIGN.md §6 Footer): quick links,
 * courses, contact details, social icons, an embedded map and copyright.
 */
export async function SiteFooter() {
  const [t, nav, content, programs] = await Promise.all([
    getTranslations('Layout'),
    getTranslations('Layout.nav'),
    getSiteContent(),
    listProgramsIfAvailable(),
  ]);
  // Without the API the column still links to the Programs page.
  const courses = (programs ?? []).filter((program) => program.kind === 'TRAINING');
  const { contact, social } = content;
  const quickLinks = [
    { href: '/', label: nav('home') },
    { href: '/about', label: nav('about') },
    { href: '/internship', label: nav('internship') },
    { href: '/talent', label: nav('marketplace') },
    { href: '/services', label: nav('services') },
    { href: '/success-stories', label: nav('stories') },
    { href: '/contact', label: nav('contact') },
  ];

  return (
    <footer className="border-t border-outline-strong/20 bg-surface-inverse pt-4xl pb-2xl text-on-surface-inverse">
      <Container className="flex flex-col gap-3xl">
        <div className="grid grid-cols-1 gap-2xl sm:grid-cols-2 lg:grid-cols-5">
          <div className="flex flex-col gap-md">
            <Link href="/" className="self-start rounded-sm focus-ring-on-dark">
              <Logo tone="inverse" />
            </Link>
            <p className="text-label text-accent-on-dark">{t('footer.slogan')}</p>
            <p className="text-body-sm text-balance text-outline">{t('footer.tagline')}</p>
          </div>

          <FooterColumn title={t('footer.quickLinks')}>
            {quickLinks.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className={linkClasses}>
                  {link.label}
                </Link>
              </li>
            ))}
          </FooterColumn>

          <FooterColumn title={t('footer.courses')}>
            {courses.slice(0, FOOTER_PROGRAM_COUNT).map((course) => (
              <li key={course.slug}>
                <Link href={`/courses/${course.slug}`} className={linkClasses}>
                  {course.name}
                </Link>
              </li>
            ))}
            {courses.length === 0 && (
              <li>
                <Link href="/courses" className={linkClasses}>
                  {t('footer.allPrograms')}
                </Link>
              </li>
            )}
          </FooterColumn>

          <FooterColumn title={t('footer.contact')}>
            <li className="flex items-center gap-sm">
              <Phone
                className="size-4 shrink-0 text-accent-on-dark"
                strokeWidth={1.75}
                aria-hidden
              />
              <a href={telHref(contact.phone)} className={`${linkClasses} tabular-nums`}>
                {formatPhone(contact.phone)}
              </a>
            </li>
            <li className="flex items-center gap-sm">
              <Mail
                className="size-4 shrink-0 text-accent-on-dark"
                strokeWidth={1.75}
                aria-hidden
              />
              <a href={`mailto:${contact.email}`} className={linkClasses}>
                {contact.email}
              </a>
            </li>
            <li className="flex items-start gap-sm">
              <MapPin
                className="mt-0.5 size-4 shrink-0 text-accent-on-dark"
                strokeWidth={1.75}
                aria-hidden
              />
              <span className="text-body-sm text-outline">{contact.address}</span>
            </li>
          </FooterColumn>

          <div className="flex flex-col gap-md">
            <h2 className="text-label text-on-surface-inverse">{t('footer.followUs')}</h2>
            <ul className="flex items-center gap-sm">
              {social.map((item) => (
                <li key={item.network}>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={t('footer.socialLink', {
                      network: socialNetworkNames[item.network],
                    })}
                    className="inline-flex size-11 items-center justify-center rounded-md bg-on-surface-inverse/10 text-on-surface-inverse transition-colors duration-120 ease-out hover:bg-primary focus-ring-on-dark"
                  >
                    <SocialIcon network={item.network} className="size-5" />
                  </a>
                </li>
              ))}
            </ul>
            <iframe
              title={t('footer.mapTitle')}
              src={mapEmbedUrl(contact.mapQuery)}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="aspect-4/3 w-full rounded-lg border border-outline-strong/30"
            />
          </div>
        </div>

        <div className="flex flex-col items-start justify-between gap-md border-t border-outline-strong/20 pt-xl sm:flex-row sm:items-center">
          <p className="text-caption text-outline">
            {t('footer.copyright', { year: new Date().getFullYear() })}
          </p>
          <p className="text-caption text-outline">{t('footer.location')}</p>
        </div>
      </Container>
    </footer>
  );
}

function FooterColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-md">
      <h2 className="text-label text-on-surface-inverse">{title}</h2>
      <ul className="flex flex-col gap-sm">{children}</ul>
    </div>
  );
}
