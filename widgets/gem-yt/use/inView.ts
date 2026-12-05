// inView — Channels in view (moved from Widget.vue, GEM YT 0.27.0: the same code, what it needs from the rest read through d)
import type { Channel } from '../core/items'
import type { Ref, Reactive } from 'vue'

/** What InView needs from the rest of GEM YT (Widget.vue passes it, read when used). */
export interface InViewDeps {
  readonly RACK: number
  readonly channels: Ref<Channel[]>
  readonly loadVideos: (c: Channel, fresh: boolean, pictureCount?: number, prio?: number) => Promise<void>
  readonly openCreator: (id: string) => void
  readonly problem: Ref<{ text: string; action?: 'standard' | 'retry' } | null>
  readonly readNow: Set<string>
  readonly reading: Reactive<Set<string>>
}

export function useInView(d: InViewDeps) {
  // 200+ subscriptions: reading every channel (8 s each) would take half an hour and most of the day's 300 reads. Only
  // the ones Creators shows are read (onCreatorsRange), one at a time as GEM Shell paces them.
  let wanted: string[] = []
  let readsRunning = false
  /** ⟳: each channel read again (not from GEM Shell's cache) the first time it's seen after. */
  let refreshing = false
  const refreshed = new Set<string>()

  async function runReads() {
    if (readsRunning) return
    readsRunning = true
    try {
      for (;;) {
        if (d.problem.value) break
        const id = wanted.find(x => !d.readNow.has(x) && !d.reading.has(x))
        if (!id) break
        const fresh = refreshing && !refreshed.has(id)
        refreshed.add(id)
        const c = d.channels.value.find(x => x.id === id)
        if (!c) { wanted = wanted.filter(x => x !== id); continue }
        await d.loadVideos(c, fresh, 0, d.RACK)
      }
    } finally { readsRunning = false }
  }

  /** The channel list without GEM Shell's menu (an older shell): a channel chosen opens its videos. */
  function jump(ev: Event) {
    const select = ev.target as HTMLSelectElement
    const id = select.value
    select.value = ''
    if (id) d.openCreator(id)
  }
  return { refreshed, runReads, jump, get refreshing() { return refreshing }, set refreshing(v: typeof refreshing) { refreshing = v }, get wanted() { return wanted }, set wanted(v: typeof wanted) { wanted = v }, get readsRunning() { return readsRunning }, set readsRunning(v: typeof readsRunning) { readsRunning = v } }
}
