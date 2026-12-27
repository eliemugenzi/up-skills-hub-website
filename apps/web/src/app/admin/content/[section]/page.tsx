import { ExternalLink } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { AboutForm, ApproachForm } from '@/components/admin/site/about-forms';
import { ContactForm, SocialForm } from '@/components/admin/site/contact-forms';
import { HeroForm, IntroForm, StatsForm } from '@/components/admin/site/home-forms';
import { SectionNav } from '@/components/admin/site/section-nav';
import { siteContentPage, type SiteContentSlug } from '@/components/admin/site/sections';
import { SkillsAdmin } from '@/components/admin/site/skills-admin';
import { TeamAdmin } from '@/components/admin/site/team-admin';
import { buttonVariants } from '@/components/ui/button';
import { getAdminSiteContent } from '@/lib/data/admin-content';
import { getAdminSkills } from '@/lib/data/talent';

type Props = { params: Promise<{ section: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [t, { section }] = await Promise.all([getTranslations('AdminSite'), params]);
  const page = siteContentPage(section);
  return {
    title: page ? t('metaTitleSection', { section: t(`sections.${page.slug}`) }) : t('metaTitle'),
    robots: { index: false, follow: false },
  };
}

const FORMS = {
  hero: HeroForm,
  stats: StatsForm,
  intro: IntroForm,
  about: AboutForm,
  approach: ApproachForm,
  contact: ContactForm,
  social: SocialForm,
} as const satisfies Record<Exclude<SiteContentSlug, 'team' | 'skills'>, unknown>;

/**
 * AD9 Site content (FR-ADM-08): the public site's sections, one per address.
 * Publishing goes live at once (no drafts), so the export's live preview is
 * a "View page" link to the live page instead.
 */
export default async function AdminSiteContentPage({ params }: Props) {
  const page = siteContentPage((await params).section);
  if (!page) notFound();
  const t = await getTranslations('AdminSite');

  let editor;
  if (page.slug === 'skills') {
    editor = <SkillsAdmin skills={await getAdminSkills()} />;
  } else if (page.slug === 'team') {
    const site = await getAdminSiteContent();
    editor = <TeamAdmin team={site.team} published={site.teamPublished} />;
  } else {
    const site = await getAdminSiteContent();
    const Form = FORMS[page.slug];
    // A fresh form per section, so switching sections never keeps another's edits.
    editor = <Form key={page.slug} content={site.content} published={site.published} />;
  }

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <div className="flex flex-col gap-md lg:flex-row lg:items-start lg:justify-between">
        <div className="flex min-w-0 max-w-prose flex-col gap-sm">
          <h1 className="text-h2-mobile text-on-surface lg:text-h1">{t('title')}</h1>
          <p className="text-body-md text-on-surface-variant">{t('pageIntro')}</p>
        </div>
        {page.view ? (
          <a
            href={page.view}
            target="_blank"
            rel="noopener"
            className={buttonVariants({ variant: 'secondary', className: 'shrink-0' })}
          >
            <ExternalLink className="size-5" strokeWidth={1.75} aria-hidden />
            {t('viewPage')}
            <span className="sr-only"> {t('opensInNewTab')}</span>
          </a>
        ) : null}
      </div>
      <div className="grid items-start gap-xl lg:grid-cols-[16rem_minmax(0,1fr)]">
        <SectionNav active={page.slug} />
        <div className="min-w-0 max-w-form-wide rounded-lg border border-outline bg-surface">
          {editor}
        </div>
      </div>
    </div>
  );
}
