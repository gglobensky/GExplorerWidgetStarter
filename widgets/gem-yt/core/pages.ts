// GEM YT's pages and its channels' order and filter (0.25.0: from Widget.vue, the bar shares them). Pure: types only.
/** 0.7.0: the header ribbon's look (per copy) */
export type RibbonLook = 'banner' | 'picture' | 'theme' | 'off'
/** 0.4.0: GEM YT's pages (the GEM parts), and Standard mode (YouTube's own site). 1.0 (0.10.0): the racks are gone. */
export type Page = 'feed' | 'creators' | 'discover'
/** 0.9.0: 'channel', a channel's videos (from a page: not kept, ‹ goes back to it) */
export type Mode = Page | 'standard' | 'channel'
/** 0.3.7: the channels' order (per copy). */
export type SortBy = 'latest' | 'name' | 'subsDown' | 'subsUp' | 'rate'
export type Filter = 'all' | 'active' | 'overdue' | 'quiet' | 'dead' | 'gems' | 'rising' | 'big' | 'unknown' | 'encouraged' | `topic:${string}`
