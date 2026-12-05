// channels — GEM YT mode (0.2) (moved from Widget.vue, GEM YT 0.27.0: the same code, what it needs from the rest read through d)
import { ref, watch, reactive, shallowRef, computed } from 'vue'
import type { Channel, Video } from '../core/items'
import { emptyLedger, lastUpload } from '../core/memory'
import type { Ref } from 'vue'

/** What Channels needs from the rest of GEM YT (Widget.vue passes it, read when used). */
export interface ChannelsDeps {
  readonly encouragedCount: Ref<number | null, number | null>
  readonly readEncouragedIds: () => Promise<void>
  readonly settleOrder: () => void
}

export function useChannels(d: ChannelsDeps) {
  const channels = ref<Channel[]>([])
  // 0.9.6: the Encouraged filter asked again when the count changes or the channels are read (here: after both exist)
  watch(() => [d.encouragedCount.value, channels.value.length] as const, () => { void d.readEncouragedIds() })
  /** channel id -> its videos (absent: not read yet) */
  const videos = reactive(new Map<string, Video[]>())
  /** picture address (the page's) -> GEM Shell's local one */
  const pictures = reactive(new Map<string, string>())
  /** 0.2.4: pictures that couldn't be made ("No picture", not a shimmer) */
  const noPicture = reactive(new Set<string>())
  /** 0.2.4: feed id -> its videos (YouTube's own lists: FEEDS) */
  const feeds = reactive(new Map<string, Video[]>())
  const loading = ref(false)
  const reading = reactive(new Set<string>())
  /** What stops GEM YT's pages: the reason sdk.pageData gave, in words, and what can be done. */
  const problem = ref<{ text: string; action?: 'standard' | 'retry' } | null>(null)
  /** 0.3.0: racks and feeds read in this session (the others are remembered ones, read again as they're seen). */
  const readNow = new Set<string>()
  /** 0.3.0: pictures GEM Shell confirmed this session (a remembered one is shown at once, asked again once its rack is read). */
  const verified = new Set<string>()
  /** 0.3.0: what GEM YT learns about each channel over time (memory.ts); ledgerVersion bumps on each change. */
  const ledger = shallowRef(emptyLedger())
  const ledgerVersion = ref(0)
  /** 0.3.0: the channel the background survey is reading (not "Stocking shelves…": nothing on screen waits for it). */
  const surveyId = ref<string | null>(null)

  // 0.2.5: your channels in the order they last posted (newest first), from Fresh from your subscriptions (YouTube's
  // own list of your subscriptions' latest videos) and the channels already read; channels seen in neither keep YouTube's
  // order after them. Set once that list is read (and again on ⟳), not as each channel comes in: tiles don't jump around.
  const channelOrder = ref<Map<string, number> | null>(null)
  const ordered = computed(() => {
    const order = channelOrder.value
    if (!order) return channels.value
    return [...channels.value].sort((a, b) => (order.get(a.id) ?? Infinity) - (order.get(b.id) ?? Infinity))
  })
  /** A channel by what a feed's video says of it: its id, else its handle, else its name. */
  const followed = computed(() => {
    const ids = new Map<string, Channel>(), handles = new Map<string, Channel>(), names = new Map<string, Channel>()
    for (const c of channels.value) {
      ids.set(c.id, c)
      if (c.handle) handles.set(c.handle.toLowerCase(), c)
      names.set(c.name.toLowerCase(), c)
    }
    return (v: Video): Channel | undefined =>
      (v.channelId && ids.get(v.channelId)) || (v.channelHandle && handles.get(v.channelHandle.toLowerCase())) || (v.channelName && names.get(v.channelName.toLowerCase())) || undefined
  })
  const time = (iso: string | undefined) => { const t = iso ? Date.parse(iso) : NaN; return Number.isFinite(t) ? t : undefined }

  function orderChannels() {
    const latest = new Map<string, number>()
    const feed = feeds.get('feed:subscriptions') ?? []
    // The feed is newest first: a video without a date counts as just after the one before it
    let last = Date.now()
    for (const v of feed) {
      const t = time(v.published) ?? last
      last = t
      const c = followed.value(v)
      if (c && !(latest.get(c.id)! >= t)) latest.set(c.id, t)
    }
    for (const [id, list] of videos) {
      const t = list.map(v => time(v.published)).find((x): x is number => x !== undefined)
      if (t !== undefined && !(latest.get(id)! >= t)) latest.set(id, t)
    }
    // 0.3.0: and what the ledger knows (channels read in earlier sessions, or by the survey)
    for (const c of channels.value) {
      const t = lastUpload(ledger.value, c.id)
      if (t !== undefined && !(latest.get(c.id)! >= t)) latest.set(c.id, t)
    }
    const ranked = channels.value.filter(c => latest.has(c.id)).sort((a, b) => latest.get(b.id)! - latest.get(a.id)!)
    const order = new Map<string, number>()
    ranked.forEach((c, i) => order.set(c.id, i))
    channels.value.forEach((c, i) => { if (!order.has(c.id)) order.set(c.id, ranked.length + i) })
    channelOrder.value = order
    d.settleOrder()
  }
  return { channels, videos, pictures, noPicture, feeds, loading, reading, problem, readNow, verified, ledger, ledgerVersion, surveyId, channelOrder, ordered, followed, time, orderChannels }
}
