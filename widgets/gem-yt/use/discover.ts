// discover — 0.4.0: Discover (moved from Widget.vue, GEM YT 0.27.0: the same code, what it needs from the rest read through d)
import { ref, computed, watch } from 'vue'
import { emptyDiscover, DISCOVER_DOC, suggested, hideFeaturedBy, featuredNext, channelUrl, hide as hideSuggested, unhideAll } from '../core/discover'
import type { Suggested } from '../core/discover'
import type { DiscoverCard } from '../parts/cards'
import { channelParam } from '../core/items'
import type { WidgetSdk } from 'gexplorer/widgets'
import type { Mode } from '../core/pages'
import type { Channel, Video } from '../core/items'
import type { ShownTags } from '../core/tags'
import type { Ref, ComputedRef, Reactive } from 'vue'

/** What Discover needs from the rest of GEM YT (Widget.vue passes it, read when used). */
export interface DiscoverDeps {
  readonly AVATAR: { width: number; height: number; }
  readonly LATER: number
  readonly OPEN: number
  readonly THUMB: { width: number; height: number; }
  readonly canSave: boolean
  readonly channels: Ref<Channel[]>
  readonly followed: ComputedRef<(v: Video) => Channel | undefined>
  readonly loadFeed: (id: string, fresh: boolean, pictureCount?: number, prio?: number) => Promise<void>
  readonly mode: Ref<Mode>
  readonly ordered: ComputedRef<{ id: string; name: string; handle?: string | undefined; avatar?: string | undefined; subscribers?: number | undefined; videos?: number | undefined; verified?: boolean | undefined; description?: string | undefined; }[]>
  readonly picture: (url: string | undefined, size: { width: number; height: number }, prio?: number) => void
  readonly pictures: Reactive<Map<string, string>>
  readonly readFeatured: (c: Channel) => Promise<void>
  readonly readNow: Set<string>
  readonly reading: Reactive<Set<string>>
  readonly sdk: WidgetSdk | undefined
  readonly showStandard: (url?: string) => Promise<void>
  readonly snack: (text: string) => void
  readonly tags: ComputedRef<ShownTags>
  readonly yt: any
}

export function useDiscover(d: DiscoverDeps) {
  const discoverDoc = ref(emptyDiscover())
  const discoverVersion = ref(0)
  let discoverTimer: ReturnType<typeof setTimeout> | null = null
  function discoverChanged() {
    discoverVersion.value++
    if (!d.canSave || discoverTimer) return
    discoverTimer = setTimeout(() => { discoverTimer = null; void saveDiscover() }, 3000)
  }
  async function saveDiscover() {
    if (d.canSave) await d.sdk?.configWrite?.(DISCOVER_DOC, discoverDoc.value).catch(err => console.warn('[GEM YT] Discover not saved', err))
  }
  const follows = (s: Suggested) => !!d.followed.value({ id: '', title: '', channelId: s.id, channelHandle: s.handle, channelName: s.name })
  const discoverCards = computed<DiscoverCard[]>(() => {
    void discoverVersion.value
    return suggested(discoverDoc.value, follows).map(s => ({
      id: s.id, name: s.name, handle: s.handle, avatar: s.avatar, count: s.n, last: s.last, videos: s.videos,
      featuredBy: s.by?.map(b => ({ id: b.id, name: b.name })), subscribers: s.subscribers, tags: borrowedTags(s),
    }))
  })
  /** 0.13.3: your tags on the channels that feature it (no read needed), 4 at most, each once. */
  function borrowedTags(s: Suggested): Array<{ name: string; from: string }> {
    const out: Array<{ name: string; from: string }> = []
    for (const b of s.by ?? []) {
      for (const t of d.tags.value.aisles) {
        if (!t.channels.includes(b.id) || out.some(x => x.name === t.name)) continue
        out.push({ name: t.name, from: b.name })
        if (out.length >= 4) return out
      }
    }
    return out
  }
  function hideAllFeaturedBy(by: { id: string; name: string }) {
    hideFeaturedBy(discoverDoc.value, by)
    discoverChanged()
    d.snack(`Discover won’t show the channels ${by.name} features (Show them brings them back).`)
  }
  const learning = computed(() => d.reading.has('feed:home') || [...d.reading].some(k => k.startsWith('featured:')))
  /** Your home page read (again: fresh), for Discover to learn from; then the cards' pictures. */
  async function learnSuggestions(fresh: boolean) {
    if (!d.yt) return
    if (fresh || !d.readNow.has('feed:home')) await d.loadFeed('feed:home', fresh, 0, d.OPEN)
    askDiscoverPictures()
    // 0.13.1: ⟳ Look for more also reads one of your channels' featured channels (the next one due) at once
    if (fresh) {
      const fid = featuredNext(discoverDoc.value, d.ordered.value.map(c => c.id), x => !channelParam(d.channels.value.find(c => c.id === x)!), Date.now())
      const fc = fid ? d.channels.value.find(x => x.id === fid) : undefined
      if (fc) { await d.readFeatured(fc); askDiscoverPictures() }
    }
  }
  /** The pictures of the first cards (GEM Shell makes only what this session read: the rest stay plain). */
  function askDiscoverPictures() {
    for (const c of discoverCards.value.slice(0, 60)) {
      d.picture(c.avatar, d.AVATAR, d.LATER)
      for (const v of c.videos) d.picture(v.thumbnail, d.THUMB, d.LATER)
    }
  }
  watch(() => discoverCards.value.length, () => { if (d.mode.value === 'discover') askDiscoverPictures() })
  const discoverPicture = (url: string | undefined) => (url ? d.pictures.get(url) : undefined)
  function openSuggested(id: string) {
    const s = discoverDoc.value.channels[id]
    if (s) void d.showStandard(channelUrl(s))
  }
  function hideSuggestion(id: string) { hideSuggested(discoverDoc.value, id); discoverChanged() }
  function unhideSuggestions() { unhideAll(discoverDoc.value); discoverChanged() }
  function playVideo(id: string) { void d.showStandard(`https://www.youtube.com/watch?v=${encodeURIComponent(id)}`) }
  return { discoverDoc, discoverChanged, saveDiscover, discoverCards, hideAllFeaturedBy, learning, learnSuggestions, discoverPicture, openSuggested, hideSuggestion, unhideSuggestions, playVideo, get discoverTimer() { return discoverTimer }, set discoverTimer(v: typeof discoverTimer) { discoverTimer = v } }
}
