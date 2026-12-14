/** The Success Stories tabs (FR-STR-01), kept in the `?tab=` search param. */
export const STORY_TABS = ['testimonials', 'internships', 'projects'] as const;
export type StoryTab = (typeof STORY_TABS)[number];

/** Reads `?tab=`; anything unknown falls back to the first tab. */
export function parseStoryTab(value: string | string[] | undefined): StoryTab {
  const tab = Array.isArray(value) ? value[0] : value;
  return STORY_TABS.find((t) => t === tab) ?? 'testimonials';
}

export function storyTabHref(tab: StoryTab): string {
  return tab === 'testimonials' ? '/success-stories' : `/success-stories?tab=${tab}`;
}
