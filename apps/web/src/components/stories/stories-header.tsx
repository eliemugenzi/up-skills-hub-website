import { getTranslations } from 'next-intl/server';
import { Container, SectionHeader } from '@/components/ui/section';
import { LinkTabs } from '@/components/ui/link-tabs';
import { STORY_TABS, type StoryTab, storyTabHref } from './stories-tabs';

/** P9 header: overline, H1, intro and the underline tabs (FR-STR-01). */
export async function StoriesHeader({ active }: { active: StoryTab }) {
  const t = await getTranslations('SuccessStories');
  return (
    <section className="bg-surface-alt pt-4xl">
      <Container className="flex flex-col gap-2xl">
        <SectionHeader
          level={1}
          overline={t('header.overline')}
          title={t('header.title')}
          intro={t('header.intro')}
        />
        <LinkTabs
          label={t('tabs.label')}
          items={STORY_TABS.map((tab) => ({
            label: t(`tabs.${tab}`),
            href: storyTabHref(tab),
            active: tab === active,
          }))}
        />
      </Container>
    </section>
  );
}
