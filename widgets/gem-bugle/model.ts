export const BUGLE_SECTIONS = [
  'latest',
  'world',
  'local',
  'business',
  'technology',
  'science',
  'culture',
  'sports',
  'opinion',
  'brightside',
] as const

export type BugleSection = typeof BUGLE_SECTIONS[number]
export type SourceSection = BugleSection | 'auto'
export type SourceDisplay = 'headlines' | 'summary'
/** 0.5.0: the built-in desks (desks/*.ts): an API the Bugle reads itself, no address to add. */
export type DeskId = 'wikipedia' | 'hackernews' | 'gdelt'

export type BugleSource = {
  id: string
  feedUrl: string
  siteUrl?: string
  title: string
  customTitle?: boolean
  description?: string
  language?: string
  section: SourceSection
  display: SourceDisplay
  enabled: boolean
  addedAt: number
  lastFetchedAt?: number
  lastCheckedAt?: number
  lastItemCount?: number
  lastError?: string
  /** 0.5.0: a built-in desk (its feedUrl is the address it reads, for the colophon). */
  desk?: DeskId
  /** 0.5.0: the default this source came from (defaults.ts), so a removed default never comes back. */
  defaultId?: string
}

export type FeedItem = {
  id: string
  title: string
  url: string
  publishedAt?: number
  author?: string
  summary?: string
  categories: string[]
  imageUrl?: string
  /** 0.5.0: the publication that wrote it, when the source gathers several (GDELT: the outlet's domain). */
  outlet?: string
  /** 0.5.0: how much the source itself rates it (Wikipedia's In the news, Hacker News' points), 0 to 3. */
  weight?: number
  /** 0.5.0: a source that points at other outlets' stories (Hacker News, Wikipedia): never the story shown. */
  aggregator?: boolean
}

export type FeedDocument = {
  feedUrl: string
  siteUrl?: string
  title: string
  description?: string
  language?: string
  items: FeedItem[]
}

export type SourceCandidate = {
  feed: FeedDocument
  discoveredAs?: string
}

export type BugleItem = FeedItem & {
  sourceId: string
  sourceTitle: string
  section: BugleSection
  display: SourceDisplay
}

export type SourceDocument = {
  version: 1
  sources: BugleSource[]
  /** 0.5.0: the defaults (defaults.ts) already offered, once each. */
  defaults?: string[]
}

export function sectionLabel(section: BugleSection): string {
  if (section === 'brightside') return 'The Bright Side'
  return section.charAt(0).toUpperCase() + section.slice(1)
}

/** 0.5.0: Wikipedia's day (desks/wikipedia.ts), for the inside page. */
export type WikiArticle = { title: string; url: string; extract?: string; imageUrl?: string; views?: number }
export type WikiPicture = { title: string; url: string; imageUrl: string; description?: string; credit?: string; license?: string }
export type WikiOnThisDay = { year: number; text: string; url?: string }
export type WikiDay = {
  dateKey: string
  featured?: WikiArticle
  picture?: WikiPicture
  mostRead: WikiArticle[]
  onThisDay: WikiOnThisDay[]
}
