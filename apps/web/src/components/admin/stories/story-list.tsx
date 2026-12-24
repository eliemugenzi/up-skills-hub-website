import { type AdminStory, formatDate } from '@up-skills-hub/shared';
import { MessageSquareQuote } from 'lucide-react';
import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { RowControls } from '@/components/admin/content/row-controls';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { DeleteItem } from './delete-item';
import { StoryDrawer } from './story-drawer';

/**
 * AD12 Testimonials / Internship experiences list: cards in website order
 * with status, consent and the row controls. Moving works on the full list,
 * so the arrows are left out while a filter is on.
 */
export async function StoryList({
  stories,
  total,
  filtered,
  programs,
}: {
  stories: AdminStory[];
  /** How many stories the tab has before filtering. */
  total: number;
  filtered: boolean;
  programs: string[];
}) {
  const t = await getTranslations('AdminStories');
  const type = stories[0]?.type;

  if (stories.length === 0) {
    return (
      <EmptyState
        icon={<MessageSquareQuote className="size-6" strokeWidth={1.75} aria-hidden />}
        title={t(total === 0 ? 'list.emptyTitle' : 'list.noMatchTitle')}
        description={t(total === 0 ? 'list.emptyText' : 'list.noMatchText')}
      />
    );
  }

  return (
    <ol
      aria-label={t(type === 'INTERNSHIP' ? 'list.internshipsLabel' : 'list.testimonialsLabel')}
      className="grid gap-lg lg:grid-cols-2"
    >
      {stories.map((story, index) => {
        const status = t(story.visible ? 'status.published' : 'status.hidden');
        return (
          <li
            key={story.id}
            className="flex flex-col gap-md rounded-lg border border-outline bg-surface p-lg"
          >
            {story.featured ? (
              <Badge tone="highlight" className="self-start">
                {t('status.featured')}
              </Badge>
            ) : null}
            <div className="flex items-center gap-md">
              {story.imageUrl ? (
                <div className="relative size-16 shrink-0 overflow-hidden rounded-md bg-surface-alt">
                  <Image
                    src={story.imageUrl}
                    alt={t('drawer.currentImage')}
                    fill
                    sizes="64px"
                    className="object-cover"
                  />
                </div>
              ) : (
                <Avatar name={story.name} src={story.photoUrl} />
              )}
              <div className="flex min-w-0 flex-col">
                <h2 className="truncate text-h4 text-on-surface">{story.name}</h2>
                <p className="truncate text-body-sm text-on-surface-variant">{story.course}</p>
              </div>
            </div>
            <blockquote className="flex-1 text-body-md text-on-surface">“{story.quote}”</blockquote>
            <p
              className={
                story.consentAt
                  ? 'text-caption text-on-surface-variant'
                  : 'text-caption text-warning'
              }
            >
              {story.consentAt
                ? story.consentBy
                  ? t('status.consent', {
                      date: formatDate(story.consentAt),
                      name: story.consentBy,
                    })
                  : t('status.consentNoName', { date: formatDate(story.consentAt) })
                : t('status.noConsent')}
            </p>
            <div className="flex flex-wrap items-center gap-sm border-t border-outline pt-md">
              <RowControls
                target={{
                  kind: 'story',
                  key: story.id,
                  name: story.name,
                  visible: story.visible,
                }}
                position={index + 1}
                count={stories.length}
                canMove={!filtered}
                canShow={Boolean(story.consentAt)}
              />
              <StoryDrawer story={story} type={story.type} programs={programs} />
              <DeleteItem
                kind="story"
                id={story.id}
                name={story.name}
                detail={`${story.course} · ${status}`}
              />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
