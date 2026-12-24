'use client';

import {
  ABOUT_PARAGRAPHS_MAX,
  aboutSectionSchema,
  type AdminSiteContent,
  APPROACH_STEPS_MAX,
  APPROACH_STEPS_MIN,
  approachSectionSchema,
  type ApproachSectionInput,
  SiteImageSection,
  SiteSection,
} from '@up-skills-hub/shared';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useFieldArray, useFormContext } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { ItemCard, ItemControls, TextField, useListError } from './form-fields';
import { SectionEditor } from './section-editor';

type Content = AdminSiteContent['content'];
type Published = AdminSiteContent['published'];

type AboutValues = {
  /** One object per paragraph, as useFieldArray needs; sent as plain strings. */
  intro: { text: string }[];
  mission: string;
  vision: string;
  imageAlt: string;
};

const aboutInput = (values: AboutValues) => ({
  ...values,
  intro: values.intro.map((paragraph) => paragraph.text),
});

function ParagraphFields() {
  const t = useTranslations('AdminSite');
  const { control } = useFormContext<AboutValues>();
  const { fields, move, remove, append } = useFieldArray({ control, name: 'intro' });
  const error = useListError('intro');
  return (
    <div className="flex flex-col gap-md">
      {fields.map((field, index) => {
        const label = t('about.paragraph', { number: index + 1 });
        return (
          <ItemCard
            key={field.id}
            title={label}
            controls={
              <ItemControls
                label={label}
                index={index}
                count={fields.length}
                onMove={move}
                onRemove={fields.length > 1 ? () => remove(index) : undefined}
              />
            }
          >
            <TextField
              name={`intro.${index}.text`}
              label={t('about.paragraphText')}
              helper={index === 0 ? t('about.boldHelper') : undefined}
              multiline
              rows={4}
              maxLength={800}
            />
          </ItemCard>
        );
      })}
      <FieldError id="site-intro-error" message={error} />
      {fields.length < ABOUT_PARAGRAPHS_MAX ? (
        <Button
          type="button"
          variant="secondary"
          size="compact"
          className="self-start"
          onClick={() => append({ text: '' })}
        >
          <Plus className="size-4" strokeWidth={1.75} aria-hidden />
          {t('about.addParagraph')}
        </Button>
      ) : null}
    </div>
  );
}

/** About Us: the story, mission and vision, and the photo beside them (FR-ABT-01). */
export function AboutForm({ content, published }: { content: Content; published: Published }) {
  const t = useTranslations('AdminSite');
  const { about } = content;
  const defaults: AboutValues = {
    intro: about.intro.map((text) => ({ text })),
    mission: about.mission,
    vision: about.vision,
    imageAlt: about.imageAlt,
  };
  return (
    <SectionEditor
      section={SiteSection.ABOUT}
      title={t('sections.about')}
      description={t('about.description')}
      defaults={defaults}
      schema={aboutSectionSchema}
      toInput={aboutInput}
      published={published.ABOUT}
      image={{
        section: SiteImageSection.ABOUT,
        currentUrl: about.imageUrl,
        label: t('about.image'),
        helper: t('about.imageHelper'),
      }}
    >
      <ParagraphFields />
      <TextField name="mission" label={t('about.mission')} multiline maxLength={400} />
      <TextField name="vision" label={t('about.vision')} multiline maxLength={400} />
      <TextField
        name="imageAlt"
        label={t('imageAlt')}
        helper={t('imageAltHelper')}
        maxLength={160}
      />
    </SectionEditor>
  );
}

function StepFields() {
  const t = useTranslations('AdminSite');
  const { control } = useFormContext<ApproachSectionInput>();
  const { fields, move, remove, append } = useFieldArray({ control, name: 'approach' });
  const error = useListError('approach');
  return (
    <div className="flex flex-col gap-md">
      {fields.map((field, index) => {
        const label = t('approach.item', { number: index + 1 });
        return (
          <ItemCard
            key={field.id}
            title={label}
            controls={
              <ItemControls
                label={label}
                index={index}
                count={fields.length}
                onMove={move}
                onRemove={fields.length > APPROACH_STEPS_MIN ? () => remove(index) : undefined}
              />
            }
          >
            <TextField
              name={`approach.${index}.title`}
              label={t('approach.title')}
              maxLength={40}
            />
            <TextField
              name={`approach.${index}.text`}
              label={t('approach.text')}
              multiline
              rows={2}
              maxLength={200}
            />
          </ItemCard>
        );
      })}
      <FieldError id="site-approach-error" message={error} />
      {fields.length < APPROACH_STEPS_MAX ? (
        <Button
          type="button"
          variant="secondary"
          size="compact"
          className="self-start"
          onClick={() => append({ title: '', text: '' })}
        >
          <Plus className="size-4" strokeWidth={1.75} aria-hidden />
          {t('approach.add')}
        </Button>
      ) : null}
    </div>
  );
}

/** "Our training approach" on About Us: 3 to 6 numbered steps (FR-ABT-01). */
export function ApproachForm({ content, published }: { content: Content; published: Published }) {
  const t = useTranslations('AdminSite');
  const defaults: ApproachSectionInput = { approach: content.about.approach };
  return (
    <SectionEditor
      section={SiteSection.APPROACH}
      title={t('sections.approach')}
      description={t('approach.description', { min: APPROACH_STEPS_MIN, max: APPROACH_STEPS_MAX })}
      defaults={defaults}
      schema={approachSectionSchema}
      toInput={(values) => values}
      published={published.APPROACH}
    >
      <StepFields />
    </SectionEditor>
  );
}
