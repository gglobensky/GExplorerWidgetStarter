import type { BugleItem, BugleSection } from './model'
import type { Story } from './importance'

// 0.5.2 (Guillaume, 2026-12-06): the sections take a few pages, with room to breathe: two desks a page, each with its
// own lead. A desk shows the stories that fit (FitList), the rest wait for the next edition.

export type SectionGroup = { section: BugleSection; stories: Story[] }

export const SECTION_ORDER: readonly BugleSection[] = ['world', 'local', 'business', 'technology', 'science', 'culture', 'sports', 'opinion', 'latest', 'brightside']

/** A good-news story as a story of its own (they're kept out of the ranking). */
export function asStory(item: BugleItem): Story {
  return { id: `${item.sourceId}:${item.id}`, lead: item, items: [item], outlets: [item.outlet ?? item.sourceTitle], score: 0, section: item.section }
}

/** 0.12.0: `except`, the sections with a page of their own (sports: its headlines beside the scores). */
export function sectionGroups(stories: readonly Story[], items: readonly BugleItem[], perDesk = 12, except: readonly BugleSection[] = []): SectionGroup[] {
  const bright = items.filter(item => item.section === 'brightside')
    .sort((a, b) => (b.publishedAt ?? 0) - (a.publishedAt ?? 0)).map(asStory)
  return SECTION_ORDER.filter(section => !except.includes(section)).map(section => ({
    section,
    stories: (section === 'brightside' ? bright : stories.filter(story => story.section === section)).slice(0, perDesk),
  })).filter(group => group.stories.length)
}

/** Two desks a page, in order. */
export function sectionPages(groups: readonly SectionGroup[], perPage = 2): SectionGroup[][] {
  const pages: SectionGroup[][] = []
  for (let i = 0; i < groups.length; i += perPage) pages.push(groups.slice(i, i + perPage))
  return pages
}
