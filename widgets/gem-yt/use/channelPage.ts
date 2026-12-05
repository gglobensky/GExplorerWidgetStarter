// channelPage — 0.9.0: a channel's videos (moved from Widget.vue, GEM YT 0.27.0: the same code, what it needs from the rest read through d)
import { ref, computed, reactive } from 'vue'
import type { Video, Channel } from '../core/items'
import { channelParam, videoOf } from '../core/items'
import type { FeedSection, CreatorCard, VideoCard } from '../parts/cards'
import { DEEP_KEEP } from '../core/memory'
import type { Page } from '../core/pages'
import type { Ref, Reactive } from 'vue'

// 0.9.4: Latest (the channel's videos page) or Popular (YouTube's own list of the channel's most watched: the playlist
// UULP + its id; rules 2026.11.25.3: channel-popular). 0.10.1: or Oldest (the channel's videos page, GEM Shell's reader
// clicking its own Oldest first: a page choice, rules 2026.11.25.4). Kept for the session only (the memory keeps the latest).
export type ChannelSort = 'latest' | 'popular' | 'oldest'
export type OtherSort = Exclude<ChannelSort, 'latest'>

/** What ChannelPage needs from the rest of GEM YT (Widget.vue passes it, read when used). */
export interface ChannelPageDeps {
  readonly MORE_MAX: number
  readonly OPEN: number
  readonly PAGES: Array<{ value: Page; label: string; title: string }>
  readonly THUMB: { width: number; height: number; }
  readonly adoptTopic: (term: string) => void
  readonly canMore: (id: string) => boolean
  readonly cardOf: (c: Channel) => CreatorCard
  readonly channels: Ref<Channel[]>
  readonly creatorsPart: Ref<{ toTop(): void } | null>
  readonly explain: (r: { reason: string; error?: string }) => { text: string; action?: 'standard' | 'retry' }
  readonly lastPage: Ref<Page>
  readonly ledgerVersion: Ref<number, number>
  readonly loadMore: (c: Channel) => Promise<void>
  readonly loadingMore: Ref<string | null>
  readonly picture: (url: string | undefined, size: { width: number; height: number }, prio?: number) => void
  readonly problem: Ref<{ text: string; action?: 'standard' | 'retry' } | null>
  readonly reading: Reactive<Set<string>>
  readonly showPage: (p: Page) => void
  readonly showStandard: (url?: string) => Promise<void>
  readonly startNaming: (n: NonNullable<{ mode: "new"; channelId?: string | undefined; } | { mode: "rename"; } | null>) => void
  readonly videoCard: (v: Video, c?: Channel | undefined) => VideoCard
  readonly videos: Reactive<Map<string, Video[]>>
  readonly yt: any
}

export function useChannelPage(d: ChannelPageDeps) {
  const channelView = ref<string | null>(null)
  const viewedChannel = computed(() => (channelView.value ? d.channels.value.find(c => c.id === channelView.value) ?? null : null))
  const channelCard = computed(() => { void d.ledgerVersion.value; return viewedChannel.value ? d.cardOf(viewedChannel.value) : null })
  const channelSort = ref<ChannelSort>('latest')
  /** "<sort>|<channel id>" -> its videos in that order; how far More went; the one being read; those that failed */
  const sorted = reactive(new Map<string, Video[]>())
  const sortedLevel = reactive(new Map<string, number>())
  const sortedBusy = ref<string | null>(null)
  const sortedFailed = reactive(new Set<string>())
  const sortKey = (sort: OtherSort, id: string) => `${sort}|${id}`
  const SORT_WORDS: Record<OtherSort, { title: string; failed: string }> = {
    popular: { title: 'Most watched', failed: 'YouTube didn’t give this channel’s most watched videos.' },
    oldest: { title: 'Oldest first', failed: 'YouTube didn’t give this channel’s oldest videos (or this GEM Shell can’t choose an order on a page yet).' },
  }
  const popularList = (c: Channel) => (/^UC[\w-]{22}$/.test(c.id) ? `UULP${c.id.slice(2)}` : null)
  async function loadSorted(c: Channel, sort: OtherSort, level = 0) {
    if (sortedBusy.value || !d.yt) return
    const k = sortKey(sort, c.id)
    const list = sort === 'popular' ? popularList(c) : null
    const param = sort === 'oldest' ? channelParam(c) : null
    if (sort === 'popular' ? !list : !param) return
    sortedBusy.value = k
    try {
      // the parts as they come (GEM Shell's streamed reads): the list grows while it's read
      const before = sorted.get(k) ?? []
      const acc: Video[] = []
      const onPart = (p: { items: Record<string, Array<Record<string, unknown>>> }) => {
        const add = [...(p.items.playlistVideo ?? []), ...(p.items.video ?? [])].map(videoOf).filter(Boolean) as Video[]
        if (!add.length) return
        const ids = new Set(acc.map(v => v.id))
        for (const v of add) if (!ids.has(v.id)) { ids.add(v.id); acc.push(v); d.picture(v.thumbnail, d.THUMB, d.OPEN) }
        sorted.set(k, [...acc, ...before.filter(v => !ids.has(v.id))])
      }
      const more = level ? { more: level } : {}
      const r = sort === 'popular'
        ? await d.yt.read('channel-popular', { list }, { ...more, onPart })
        : await d.yt.read('channel-videos', { channel: param }, { choose: 'oldest', ...more, onPart })
      if (!r.ok) {
        sortedFailed.add(k)
        if (r.reason === 'declined' || r.reason === 'busy') d.problem.value = d.explain(r)
        else console.warn(`[GEM YT] ${c.name}: ${sort} videos not read (${r.reason})`, r.error ?? '')
        return
      }
      // An older GEM Shell reads the page as it is (Latest): not Oldest
      if (sort === 'oldest' && r.chosen !== 'oldest') { sortedFailed.add(k); console.warn(`[GEM YT] ${c.name}: this GEM Shell made no choice (page choices: a newer GEM Shell)`); return }
      sortedFailed.delete(k)
      // YouTube's order; a list read further keeps the same first ones
      const seen = new Set<string>()
      const got = ([...(r.items.playlistVideo ?? []), ...(r.items.video ?? [])].map(videoOf).filter(Boolean) as Video[])
        .filter(v => !seen.has(v.id) && seen.add(v.id))
      const known = sorted.get(k) ?? []
      sorted.set(k, [...got, ...known.filter(v => !seen.has(v.id))])
      if (level) sortedLevel.set(k, r.more < level ? d.MORE_MAX + 1 : level)
      for (const v of sorted.get(k) ?? []) d.picture(v.thumbnail, d.THUMB, d.OPEN)   // 0.9.5: all still missing (see loadMore)
    } finally {
      sortedBusy.value = null
    }
  }
  function setChannelSort(sort: ChannelSort) {
    channelSort.value = sort
    const c = viewedChannel.value
    if (sort !== 'latest' && c && !sorted.has(sortKey(sort, c.id))) void loadSorted(c, sort)
  }
  const channelSorts = computed(() => {
    const c = viewedChannel.value
    return [
      { id: 'latest', label: 'Latest' },
      ...(c && popularList(c) ? [{ id: 'popular', label: 'Popular' }] : []),
      ...(c && channelParam(c) ? [{ id: 'oldest', label: 'Oldest' }] : []),
    ]
  })
  const channelSection = computed<FeedSection>(() => {
    const c = viewedChannel.value
    const sort = channelSort.value
    if (c && sort !== 'latest') {
      const k = sortKey(sort, c.id)
      const list = sorted.get(k) ?? []
      const busy = sortedBusy.value === k && !list.length
      return {
        id: `channel-${sort}`, title: SORT_WORDS[sort].title, note: list.length ? `${list.length} so far` : undefined,
        cards: list.map(v => ({ ...d.videoCard(v, c), channelId: undefined })),
        empty: busy ? '' : sortedFailed.has(k) ? SORT_WORDS[sort].failed : 'Not read yet.', reading: busy,
      }
    }
    const list = c ? d.videos.get(c.id) ?? [] : []
    const busy = !!c && d.reading.has(c.id) && !list.length
    // what's remembered shows at once; "updating…" while it's read again behind
    const again = !!c && d.reading.has(c.id) && list.length > 0
    return {
      id: 'channel', title: 'Videos', note: list.length ? `${list.length} so far${again ? ' · updating…' : ''}` : undefined,
      cards: c ? list.map(v => ({ ...d.videoCard(v, c), channelId: undefined })) : [],
      empty: busy ? '' : 'No videos read yet.', reading: busy,
    }
  })
  const channelMore = computed(() => {
    const c = viewedChannel.value
    const sort = channelSort.value
    if (c && sort !== 'latest') {
      const k = sortKey(sort, c.id)
      const n = sorted.get(k)?.length ?? 0
      if (!n || (sortedLevel.get(k) ?? 0) >= d.MORE_MAX || n >= DEEP_KEEP) return null
      return { label: 'More videos', busy: sortedBusy.value === k }
    }
    if (!c || !(d.videos.get(c.id)?.length) || !d.canMore(c.id)) return null
    return { label: 'More videos', busy: d.loadingMore.value === c.id }
  })
  const channelBackLabel = computed(() => `Back to ${d.PAGES.find(p => p.value === d.lastPage.value)?.label.replace(/^\S+\s/, '') ?? 'the page'}`)
  function closeChannel() { channelView.value = null; d.showPage(d.lastPage.value) }
  function channelMoreVideos() {
    const c = viewedChannel.value
    if (!c) return
    const sort = channelSort.value
    if (sort !== 'latest') void loadSorted(c, sort, Math.min(d.MORE_MAX, (sortedLevel.get(sortKey(sort, c.id)) ?? 0) + 1))
    else void d.loadMore(c)
  }
  function openChannelPage() { const h = viewedChannel.value?.handle; if (h) void d.showStandard(`https://www.youtube.com/${h}/videos`) }
  function newTagFor(channelId: string) { d.startNaming({ mode: 'new', channelId }) }
  /** A creator's keyword on a tile: the tag of that name (adopted if there's none yet) */
  function showTopic(term: string) {
    d.adoptTopic(term)
    d.creatorsPart.value?.toTop()
  }
  return { channelView, viewedChannel, channelCard, channelSort, sorted, sortedLevel, sortKey, loadSorted, setChannelSort, channelSorts, channelSection, channelMore, channelBackLabel, closeChannel, channelMoreVideos, openChannelPage, newTagFor, showTopic }
}
