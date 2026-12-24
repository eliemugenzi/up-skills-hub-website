'use client';

import {
  type AdminSiteContent,
  heroSectionSchema,
  type HeroSectionInput,
  introSectionSchema,
  type IntroSectionInput,
  SiteImageSection,
  SiteSection,
  statsSectionSchema,
  type StatsSectionInput,
} from '@up-skills-hub/shared';
import { useTranslations } from 'next-intl';
import { useFieldArray, useFormContext } from 'react-hook-form';
import { IconSelect, ItemCard, ItemControls, TextField } from './form-fields';
import { SectionEditor } from './section-editor';

type Content = AdminSiteContent['content'];
type Published = AdminSiteContent['published'];

/** Home hero (FR-HOME-01). The two buttons are fixed: they are the main ways into the site. */
export function HeroForm({ content, published }: { content: Content; published: Published }) {
  const t = useTranslations('AdminSite');
  const { hero } = content;
  const defaults: HeroSectionInput = {
    overline: hero.overline,
    headline: hero.headline,
    highlight: hero.highlight,
    subtext: hero.subtext,
    imageAlt: hero.imageAlt,
  };
  return (
    <SectionEditor
      section={SiteSection.HERO}
      title={t('sections.hero')}
      defaults={defaults}
      schema={heroSectionSchema}
      toInput={(values) => values}
      published={published.HERO}
      image={{
        section: SiteImageSection.HERO,
        currentUrl: hero.imageUrl,
        label: t('hero.image'),
        helper: t('hero.imageHelper'),
      }}
    >
      <TextField name="overline" label={t('hero.overline')} multiline rows={2} maxLength={200} />
      <TextField name="headline" label={t('hero.headline')} maxLength={120} />
      <TextField
        name="highlight"
        label={t('hero.highlight')}
        helper={t('hero.highlightHelper')}
        maxLength={60}
      />
      <TextField name="subtext" label={t('hero.subtext')} multiline maxLength={300} />
      <div className="flex flex-col gap-xs rounded-md bg-surface-alt p-md">
        <p className="text-label text-on-surface">{t('hero.buttons')}</p>
        <p className="text-body-sm text-on-surface-variant">{t('hero.buttonsHelper')}</p>
      </div>
      <TextField
        name="imageAlt"
        label={t('imageAlt')}
        helper={t('imageAltHelper')}
        maxLength={160}
      />
    </SectionEditor>
  );
}

function StatsFields() {
  const t = useTranslations('AdminSite');
  const { control } = useFormContext<StatsSectionInput>();
  const { fields, move } = useFieldArray({ control, name: 'achievements' });
  return (
    <div className="flex flex-col gap-md">
      {fields.map((field, index) => {
        const label = t('stats.item', { number: index + 1 });
        return (
          <ItemCard
            key={field.id}
            title={label}
            controls={
              <ItemControls label={label} index={index} count={fields.length} onMove={move} />
            }
          >
            <div className="grid gap-md sm:grid-cols-2">
              <TextField
                name={`achievements.${index}.value`}
                label={t('stats.value')}
                maxLength={12}
              />
              <TextField
                name={`achievements.${index}.label`}
                label={t('stats.label')}
                maxLength={40}
              />
            </div>
            <TextField
              name={`achievements.${index}.description`}
              label={t('stats.description')}
              required={false}
              maxLength={80}
            />
            <IconSelect name={`achievements.${index}.icon`} label={t('icon')} />
          </ItemCard>
        );
      })}
    </div>
  );
}

/** The four impact counters under the Home hero, also on About Us (FR-ABT-01). */
export function StatsForm({ content, published }: { content: Content; published: Published }) {
  const t = useTranslations('AdminSite');
  const defaults: StatsSectionInput = {
    achievements: content.achievements.map((stat) => ({
      icon: stat.icon,
      value: stat.value,
      label: stat.label,
      description: stat.description ?? '',
    })),
  };
  return (
    <SectionEditor
      section={SiteSection.STATS}
      title={t('sections.stats')}
      description={t('stats.intro')}
      defaults={defaults}
      schema={statsSectionSchema}
      toInput={(values) => values}
      published={published.STATS}
    >
      <StatsFields />
    </SectionEditor>
  );
}

function PillarFields() {
  const t = useTranslations('AdminSite');
  const { control } = useFormContext<IntroSectionInput>();
  const { fields, move } = useFieldArray({ control, name: 'pillars' });
  return (
    <div className="flex flex-col gap-md">
      {fields.map((field, index) => {
        const label = t('intro.item', { number: index + 1 });
        return (
          <ItemCard
            key={field.id}
            title={label}
            controls={
              <ItemControls label={label} index={index} count={fields.length} onMove={move} />
            }
          >
            <TextField name={`pillars.${index}.title`} label={t('intro.title')} maxLength={60} />
            <TextField
              name={`pillars.${index}.text`}
              label={t('intro.text')}
              multiline
              rows={2}
              maxLength={200}
            />
            <IconSelect name={`pillars.${index}.icon`} label={t('icon')} />
          </ItemCard>
        );
      })}
    </div>
  );
}

/** "What is Up Skills Hub": the Home heading and its four pillars (FR-HOME-02). */
export function IntroForm({ content, published }: { content: Content; published: Published }) {
  const t = useTranslations('AdminSite');
  const defaults: IntroSectionInput = {
    heading: content.intro.heading,
    pillars: content.intro.pillars,
  };
  return (
    <SectionEditor
      section={SiteSection.INTRO}
      title={t('sections.intro')}
      description={t('intro.description')}
      defaults={defaults}
      schema={introSectionSchema}
      toInput={(values) => values}
      published={published.INTRO}
    >
      <TextField name="heading" label={t('intro.heading')} maxLength={120} />
      <PillarFields />
    </SectionEditor>
  );
}
