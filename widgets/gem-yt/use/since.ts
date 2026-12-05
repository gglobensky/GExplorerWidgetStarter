// since — 0.3.3: Since you were here (moved from Widget.vue, GEM YT 0.27.0: the same code, what it needs from the rest read through d)
import { ref, computed, watch } from 'vue'
import type { Video, Channel } from '../core/items'
import { channelOf, channelParam, videoOf } from '../core/items'
import { noteSubscribers, noteRead, noteAbout, noteBanner } from '../core/memory'
import { parseKeywords } from '../core/topics'
import type { Filter, Mode, SortBy } from '../core/pages'
import type { Tag } from '../core/tags'
import type { Info } from '../use/ledger'
import type { Ledger } from '../core/memory'
import type { Ref, ComputedRef, ShallowRef, Reactive } from 'vue'
import type { useMemory } from './memory'
import type { useInView } from './inView'

/** What Since needs from the rest of GEM YT (Widget.vue passes it, read when used). */
export interface SinceDeps {
  readonly AVATAR: { width: number; height: number; }
  readonly BANNER: { width: number; height: number; }
  readonly THUMB: { width: number; height: number; }
  readonly channels: Ref<Channel[]>
  readonly currentTag: ComputedRef<Tag | null>
  readonly feeds: Reactive<Map<string, Video[]>>
  readonly filter: Ref<Filter, Filter>
  readonly followed: ComputedRef<(v: Video) => Channel | undefined>
  readonly found: (c: Channel) => boolean
  readonly inViewLets: ReturnType<typeof useInView>
  readonly infos: ComputedRef<Map<string, Info>>
  readonly ledger: ShallowRef<Ledger, Ledger>
  readonly ledgerChanged: () => void
  readonly loading: Ref<boolean, boolean>
  readonly memoryLets: ReturnType<typeof useMemory>
  readonly merged: (fresh: Video[], known: Video[] | undefined) => Video[]
  readonly mode: Ref<Mode>
  readonly noPicture: Reactive<Set<string>>
  readonly ordered: ComputedRef<{ id: string; name: string; handle?: string | undefined; avatar?: string | undefined; subscribers?: number | undefined; videos?: number | undefined; verified?: boolean | undefined; description?: string | undefined; }[]>
  readonly passes: (c: Channel, f: Filter) => boolean
  readonly picked: Ref<string[], string[]>
  readonly pictures: Reactive<Map<string, string>>
  readonly problem: Ref<{ text: string; action?: 'standard' | 'retry' } | null>
  readonly quietMs: ComputedRef<number>
  readonly readNow: Set<string>
  readonly reading: Reactive<Set<string>>
  readonly refreshed: Set<string>
  readonly saveSoon: () => void
  readonly scanChannels: () => Promise<void>
  readonly sortBy: Ref<SortBy, SortBy>
  readonly time: (iso: string | undefined) => number | undefined
  readonly verified: Set<string>
  readonly videos: Reactive<Map<string, Video[]>>
  readonly yt: any
}

export function useSince(d: SinceDeps) {
  // Your channels' videos that came out since your last visit (the subscriptions feed and the racks read), newest first,
  // not the ones you watched; in the aisle shown. Not shown on a first visit, nor when there's nothing new.
  const SINCE = 'mine:since'
  /** When this visit began (saved with the memory) and when the last one did. */
  const visitAt = Date.now()
  const prevVisit = ref<number | null>(null)
  const sinceVideos = computed(() => {
    const from = prevVisit.value
    if (!from) return []
    const only = scopeIds.value
    const seen = new Set<string>()
    const out: Array<{ v: Video; t: number }> = []
    const add = (v: Video, c: Channel | undefined) => {
      if (!c || seen.has(v.id) || (only && !only.has(c.id)) || (v.watched ?? 0) >= 90) return
      const t = d.time(v.published)
      if (t === undefined || t <= from) return
      seen.add(v.id)
      out.push({ v: { ...v, channelName: c.name }, t })
    }
    for (const v of d.feeds.get('feed:subscriptions') ?? []) add(v, d.followed.value(v))
    for (const c of d.channels.value) for (const v of d.videos.get(c.id) ?? []) add(v, c)
    return out.sort((a, b) => b.t - a.t)
  })
  // 0.3.2 (Guillaume: a channel picked in the list, then its rack moved away as the racks around it were read and it
  // turned out quiet): which racks are put away is settled when the aisle is arranged (the last session's at start, the
  // subscriptions feed's order, ⟳, the filter, the setting), not each time the ledger learns something. A rack found
  // quiet meanwhile fades where it stands.
  const putAway = ref(new Set<string>())
  function settleOrder() {
    putAway.value = new Set([...d.infos.value].filter(([, i]) => i.quiet).map(([id]) => id))
  }
  watch(d.quietMs, settleOrder)
  /** The aisle: the racks' order, the put away ones at its end (the back room), as the filter says. */
  /** 0.3.6: the channels the aisle is narrowed to: the aisle shown's, else the pick (in Every channel), else all. */
  const scopeIds = computed(() => d.currentTag.value ? new Set(d.currentTag.value.channels) : d.picked.value.length ? new Set(d.picked.value) : null)
  const shownChannels = computed(() => {
    const only = scopeIds.value
    const list = d.ordered.value.filter(c => d.passes(c, d.filter.value) && d.found(c) && (!only || only.has(c.id)))
    // 0.3.7: the order chosen (latest: the arranged order above); the unknown last, ties by name
    const subs = (c: Channel) => c.subscribers
    const rate = (c: Channel) => d.infos.value.get(c.id)?.perWeek
    const by = (key: (c: Channel) => number | undefined, dir: 1 | -1) => (a: Channel, b: Channel) => {
      const x = key(a), y = key(b)
      if (x === undefined || y === undefined) return x === y ? a.name.localeCompare(b.name) : x === undefined ? 1 : -1
      return (x - y) * dir || a.name.localeCompare(b.name)
    }
    if (d.sortBy.value === 'name') list.sort((a, b) => a.name.localeCompare(b.name))
    else if (d.sortBy.value === 'subsDown') list.sort(by(subs, -1))
    else if (d.sortBy.value === 'subsUp') list.sort(by(subs, 1))
    else if (d.sortBy.value === 'rate') list.sort(by(rate, -1))
    return [...list.filter(c => !putAway.value.has(c.id)), ...list.filter(c => putAway.value.has(c.id))]
  })

  // 0.2.5: You may like without the channels you follow (YouTube's recommendations, past your subscriptions)
  const feedVideos = (id: string) => {
    const list = d.feeds.get(id)
    return list && id === 'feed:home' ? list.filter(v => !d.followed.value(v)) : list
  }
  /** The channel list in the bar: A to Z (200+ channels). */
  const byName = computed(() => [...d.channels.value].sort((a, b) => a.name.localeCompare(b.name)))
  function explain(r: { reason: string; error?: string }): { text: string; action?: 'standard' | 'retry' } {
    switch (r.reason) {
      case 'declined': return { text: 'GEM YT needs your permission to read your YouTube pages (GEM Shell asks: Try again).', action: 'retry' }
      case 'no-data': return { text: 'YouTube gave no data: you may be signed out. Sign in in Standard mode, then come back.', action: 'standard' }
      case 'needs-update': return { text: 'YouTube changed its pages: GEM YT’s rules need an update. Standard mode still works.', action: 'standard' }
      case 'busy': return { text: 'GEM Shell read YouTube many times today: try again tomorrow, or use Standard mode.', action: 'standard' }
      case 'not-declared': return { text: 'This GEM Shell can’t use GEM YT’s rules (the console says why).', action: 'standard' }
      default: return { text: `YouTube couldn’t be read (${r.error ?? r.reason}).`, action: 'retry' }
    }
  }

  // Pictures: 4 at a time (GEM Shell's image workers), the most wanted first. CHANGED (0.2.3): a FIFO had every
  // channel's avatar (all of them, asked when the subscriptions came) ahead of the first rack's covers, so the covers
  // waited for the whole list and came in all at once at the end. Now: OPEN (the department open) before RACK (a rack
  // in view: its covers and its avatar) before LATER (anything else); in the order asked within each.
  const OPEN = 0, RACK = 1, LATER = 2
  const queue: Array<{ url: string; size: { width: number; height: number }; prio: number; n: number }> = []
  let asked = 0
  let running = 0
  function picture(url: string | undefined, size: { width: number; height: number }, prio = LATER) {
    if (!url || d.verified.has(url) || d.noPicture.has(url)) return
    const q = queue.find(x => x.url === url)
    if (q) { if (prio < q.prio) { q.prio = prio; q.n = asked++ } return }
    queue.push({ url, size, prio, n: asked++ })
    pump()
  }
  let warned = 0
  function pump() {
    while (running < 4 && queue.length) {
      let best = 0
      for (let i = 1; i < queue.length; i++)
        if (queue[i].prio < queue[best].prio || queue[i].prio === queue[best].prio && queue[i].n < queue[best].n) best = i
      const { url, size } = queue.splice(best, 1)[0]
      running++
      d.yt.image(url, size).then((r: any) => {
        if (r?.ok) { d.verified.add(url); if (d.pictures.get(url) !== r.url) { d.pictures.set(url, r.url); d.saveSoon() } }
        // A remembered picture of a rack not read yet this session: GEM Shell hands out only what it read; asked again later
        else if (r?.reason === 'not-from-page') return
        else {
          d.noPicture.add(url)
          d.pictures.delete(url)
          if (warned++ < 3) console.warn('[GEM YT] picture not made:', url, r)
        }
      })
        .catch(() => { })
        .finally(() => { running--; pump() })
    }
  }

  async function loadChannels(fresh: boolean) {
    if (!d.yt) { d.problem.value = { text: 'This GEM Shell has no page data yet: update GEM Shell, or use Standard mode.', action: 'standard' }; return }
    d.loading.value = true
    d.problem.value = null
    const r = await d.yt.read('subscriptions', {}, { fresh })
    d.loading.value = false
    if (!r.ok) { d.problem.value = explain(r); return }
    d.channels.value = (r.items.channel ?? []).map(channelOf).filter(Boolean) as Channel[]
    if (!d.channels.value.length) { d.problem.value = { text: 'You follow no channel yet (or YouTube showed none).', action: 'standard' }; return }
    noteSubscribers(d.ledger.value, d.channels.value, Date.now())
    d.ledgerChanged()
    // 0.3.0: ⟳ keeps what's shown (remembered) and reads every channel again as it's seen (Creators' tiles in view)
    if (fresh) { d.readNow.clear(); d.noPicture.clear(); d.inViewLets.refreshing = true; d.refreshed.clear() }
    d.readNow.add('subscriptions')
    // the channels not read yet (all of them, the first time; then the new subscriptions): GEM Shell's scan
    void d.scanChannels()
  }

  /** A channel's latest videos (and the pictures of its first `pictures` ones; all: -1), at priority `prio`. */
  async function loadVideos(c: Channel, fresh: boolean, pictureCount = -1, prio = OPEN) {
    if (d.reading.has(c.id)) return
    const param = channelParam(c)
    if (!param) { d.videos.set(c.id, []); d.readNow.add(c.id); return }
    if (!d.readNow.has(c.id) || fresh) {
      d.reading.add(c.id)
      const r = await d.yt.read('channel-videos', { channel: param }, { fresh })
      d.reading.delete(c.id)
      d.memoryLets.lastMiss = r.ok ? null : r.reason
      if (!r.ok) {
        if (r.reason === 'declined' || r.reason === 'busy') { d.problem.value = explain(r); return }
        // the site asked whether a person is there: GEM Shell shows it (its window); not an empty channel
        if ((r.reason as string) === 'challenge') return
        d.readNow.add(c.id)
        if (!d.videos.has(c.id)) d.videos.set(c.id, [])
        return
      }
      takeChannelRead(c, r.items, r.at, prio)
    }
    const list = d.videos.get(c.id) ?? []
    picture(c.avatar, d.AVATAR, prio)
    for (const v of pictureCount < 0 ? list : list.slice(0, pictureCount)) picture(v.thumbnail, d.THUMB, prio)
  }

  /** A channel's page as read (by GEM YT, or by GEM Shell's scan): its videos, what it says of itself, its banner. */
  function takeChannelRead(c: Channel, items: Record<string, Array<Record<string, unknown>>>, at: number, prio: number) {
    const list = (items.video ?? []).map(videoOf).filter(Boolean) as Video[]
    d.readNow.add(c.id)
    d.videos.set(c.id, d.merged(list, d.videos.get(c.id)))
    noteRead(d.ledger.value, c.id, list, at)
    // what the channel says of itself (its page's metadata): search, its keywords (tags)
    const info = items.channelInfo?.[0] as Record<string, unknown> | undefined
    if (info) noteAbout(d.ledger.value, c.id, typeof info.description === 'string' ? info.description : undefined, parseKeywords(typeof info.keywords === 'string' ? info.keywords : undefined))
    // its banner (Creators): asked at once when its tile is shown
    noteBanner(d.ledger.value, c.id, (items.channelBanner?.[0] as Record<string, unknown> | undefined)?.image)
    if (d.mode.value === 'creators') picture(d.ledger.value.channels[c.id]?.banner, d.BANNER, prio)
    d.ledgerChanged()
    d.saveSoon()
  }
  return { visitAt, prevVisit, sinceVideos, settleOrder, scopeIds, shownChannels, feedVideos, byName, explain, OPEN, RACK, LATER, queue, picture, loadChannels, loadVideos, takeChannelRead }
}
