// moreVideos — 0.3.8: More videos (moved from Widget.vue, GEM YT 0.27.0: the same code, what it needs from the rest read through d)
import { reactive, ref } from 'vue'
import type { Channel, Video } from '../core/items'
import { channelParam, videoOf, FEEDS } from '../core/items'
import { noteRead, DEEP_CHANNELS, DEEP_KEEP, noteUploads } from '../core/memory'
import { noteSuggested } from '../core/discover'
import type { Suggested, Discover } from '../core/discover'
import type { Ledger } from '../core/memory'
import type { Ref, ComputedRef, ShallowRef, Reactive } from 'vue'

/** What MoreVideos needs from the rest of GEM YT (Widget.vue passes it, read when used). */
export interface MoreVideosDeps {
  readonly OPEN: number
  readonly THUMB: { width: number; height: number; }
  readonly discoverChanged: () => void
  readonly discoverDoc: Ref<{ version: 1; channels: Record<string, Suggested>; hidden: string[]; featuredRead?: Record<string, number> | undefined; hiddenBy?: { id: string; name: string; }[] | undefined; }, Discover | { version: 1; channels: Record<string, Suggested>; hidden: string[]; featuredRead?: Record<string, number> | undefined; hiddenBy?: { id: string; name: string; }[] | undefined; }>
  readonly explain: (r: { reason: string; error?: string }) => { text: string; action?: 'standard' | 'retry' }
  readonly feedVideos: (id: string) => { id: string; title: string; thumbnail?: string | undefined; length?: number | undefined; live?: boolean | undefined; published?: string | undefined; publishedText?: string | undefined; views?: number | undefined; watched?: number | undefined; channelId?: string | undefined; channelHandle?: string | undefined; channelName?: string | undefined; channelAvatar?: string | undefined; }[] | undefined
  readonly feeds: Reactive<Map<string, Video[]>>
  readonly followed: ComputedRef<(v: Video) => Channel | undefined>
  readonly ledger: ShallowRef<Ledger, Ledger>
  readonly ledgerChanged: () => void
  readonly merged: (fresh: Video[], known: Video[] | undefined) => Video[]
  readonly orderChannels: () => void
  readonly picture: (url: string | undefined, size: { width: number; height: number }, prio?: number) => void
  readonly problem: Ref<{ text: string; action?: 'standard' | 'retry' } | null>
  readonly readNow: Set<string>
  readonly reading: Reactive<Set<string>>
  readonly saveSoon: () => void
  readonly videos: Reactive<Map<string, Video[]>>
  readonly yt: any
}

export function useMoreVideos(d: MoreVideosDeps) {
  // GEM Shell reads the channel's page again and scrolls it `level` times (its rules: 5 at most), YouTube's own page
  // asking for the next videos; kept in GEM Shell's cache (the page's fresh minutes) and in the memory (deep channels).
  /** channel id -> how many scrolls were asked */
  const moreLevel = reactive(new Map<string, number>())
  const MORE_MAX = 5
  /** The channels you went further into, the last last (kept whole in the memory: memory.ts DEEP_KEEP). */
  let deepIds: string[] = []
  const loadingMore = ref<string | null>(null)
  async function loadMore(c: Channel) {
    const param = channelParam(c)
    if (!param || loadingMore.value || d.reading.has(c.id)) return
    const level = Math.min(MORE_MAX, (moreLevel.get(c.id) ?? 0) + 1)
    loadingMore.value = c.id
    d.reading.add(c.id)
    try {
      // the parts as they come (GEM Shell's streamed reads): the list grows while it's read
      const known = d.videos.get(c.id)
      const acc: Video[] = []
      const r = await d.yt.read('channel-videos', { channel: param }, {
        more: level,
        onPart: (p: { items: Record<string, Array<Record<string, unknown>>> }) => {
          const add = (p.items.video ?? []).map(videoOf).filter(Boolean) as Video[]
          if (!add.length) return
          acc.push(...add)
          d.videos.set(c.id, d.merged(acc, known))
          for (const v of add) d.picture(v.thumbnail, d.THUMB, d.OPEN)
        },
      })
      if (!r.ok) {
        if (r.reason === 'declined' || r.reason === 'busy') d.problem.value = d.explain(r)
        else console.warn(`[GEM YT] ${c.name}: more videos not read (${r.reason})`, r.error ?? '')
        return
      }
      const list = (r.items.video ?? []).map(videoOf).filter(Boolean) as Video[]
      // the list's end: fewer parts came than asked (nothing more to scroll)
      moreLevel.set(c.id, r.more < level ? MORE_MAX + 1 : level)
      d.videos.set(c.id, d.merged(list, d.videos.get(c.id)))
      noteRead(d.ledger.value, c.id, list, Date.now())
      d.ledgerChanged()
      deepIds = [...deepIds.filter(x => x !== c.id), c.id].slice(-DEEP_CHANNELS)
      d.saveSoon()
      const all = d.videos.get(c.id) ?? []
      // 0.9.5: every picture still missing, not only the new ones' (merged puts the fresh first: the tail wasn't the new
      // ones), so pictures left half-way earlier (a page left before they came, another session) come now: GEM Shell
      // hands out a picture once it read its page again (picture() skips those already made)
      for (const v of all) d.picture(v.thumbnail, d.THUMB, d.OPEN)
    } finally {
      d.reading.delete(c.id)
      loadingMore.value = null
    }
  }
  const canMore = (id: string) => (moreLevel.get(id) ?? 0) < MORE_MAX && (d.videos.get(id)?.length ?? 0) < DEEP_KEEP

  /** 0.2.4: a feed rack's videos (YouTube's own list) and the pictures of its first `pictureCount` (all: -1). */
  async function loadFeed(id: string, fresh: boolean, pictureCount = -1, prio = d.OPEN) {
    const feed = FEEDS.find(f => f.id === id)
    if (!feed || d.reading.has(id)) return
    if (!d.readNow.has(id) || fresh) {
      d.reading.add(id)
      const r = await d.yt.read(feed.page, {}, { fresh })
      d.reading.delete(id)
      if (!r.ok) {
        if (r.reason === 'declined' || r.reason === 'busy') { d.problem.value = d.explain(r); return }
        // the site asked whether a person is there: GEM Shell shows it (its window); not an empty channel
        if ((r.reason as string) === 'challenge') return
        console.warn(`[GEM YT] ${feed.title}: not read (${r.reason})`, r.error ?? '', r.problems ?? '')
        d.readNow.add(id)
        if (!d.feeds.has(id)) d.feeds.set(id, [])
        return
      }
      const list = (r.items.video ?? []).map(videoOf).filter(Boolean) as Video[]
      d.readNow.add(id)
      d.feeds.set(id, list)
      if (id === 'feed:subscriptions') {
        // 0.3.0: the feed's videos are uploads of your channels: the ledger learns them without reading each channel
        const byChannel = new Map<string, Video[]>()
        for (const v of list) { const c = d.followed.value(v); if (c) byChannel.set(c.id, [...(byChannel.get(c.id) ?? []), v]) }
        for (const [cid, vs] of byChannel) noteUploads(d.ledger.value, cid, vs)
        d.ledgerChanged()
        d.orderChannels()
      }
      // 0.4.0: Discover learns the channels You may like suggests (not yours)
      if (id === 'feed:home' && noteSuggested(d.discoverDoc.value, list, v => !!d.followed.value(v), Date.now())) d.discoverChanged()
      d.saveSoon()
    }
    const list = d.feedVideos(id) ?? []
    for (const v of pictureCount < 0 ? list : list.slice(0, pictureCount)) d.picture(v.thumbnail, d.THUMB, prio)
  }
  return { MORE_MAX, loadingMore, loadMore, canMore, loadFeed, get deepIds() { return deepIds }, set deepIds(v: typeof deepIds) { deepIds = v } }
}
