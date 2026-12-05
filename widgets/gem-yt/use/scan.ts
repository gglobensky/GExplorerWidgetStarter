// scan — Scanning your channels (moved from Widget.vue, GEM YT 0.27.0: the same code, what it needs from the rest read through d)
import { ref } from 'vue'
import type { Channel, Video } from '../core/items'
import { channelParam } from '../core/items'
import { DEEP_KEEP } from '../core/memory'
import type { Ledger } from '../core/memory'
import type { Ref, ShallowRef } from 'vue'

/** What Scan needs from the rest of GEM YT (Widget.vue passes it, read when used). */
export interface ScanDeps {
  readonly LATER: number
  readonly alive: boolean
  readonly channels: Ref<Channel[]>
  readonly ledger: ShallowRef<Ledger, Ledger>
  readonly snack: (text: string) => void
  readonly takeChannelRead: (c: Channel, items: Record<string, Array<Record<string, unknown>>>, at: number, prio: number) => void
  readonly yt: any
}

export function useScan(d: ScanDeps) {
  // The channels never read are read once by GEM Shell, as a job ("Scanning your channels": its card in the operations
  // tray while GEM YT isn't on screen, Pause and Stop there), 6 to 30 s apart, whether GEM YT is open or not. Then only
  // new subscriptions are added (the subscriptions list read again shows them), and the slow survey keeps things fresh.
  // While GEM YT is open, each read is taken as it ends; coming back, what was read meanwhile is taken from GEM Shell's
  // cache (cachedOnly: never a read of YouTube).
  const SCAN_KIND = 'scan'
  const scanInfo = ref<{ done: number; total: number; running: boolean; paused: boolean } | null>(null)
  let scanOff: (() => void) | null = null
  function neverRead(): Channel[] {
    return d.channels.value.filter(c => d.ledger.value.channels[c.id]?.readAt === undefined && !!channelParam(c))
  }
  function listenScan(h: { state(): { done: number; total: number; running: boolean; paused: boolean }; onItems(cb: (params: Record<string, string>, r: any) => void): () => void }) {
    scanOff?.()
    const byParam = new Map(d.channels.value.map(c => [channelParam(c), c] as const))
    const tick = () => { const s = h.state(); scanInfo.value = { done: s.done, total: s.total, running: s.running, paused: s.paused } }
    tick()
    scanOff = h.onItems((params, r) => {
      tick()
      // the last one: the scan ends right after (its state then)
      if (h.state().done >= h.state().total) setTimeout(tick, 400)
      const c = byParam.get(params.channel)
      if (c && r?.ok) d.takeChannelRead(c, r.items, r.at, d.LATER)
    })
  }
  async function scanChannels() {
    if (!d.yt || typeof (d.yt as any).scan !== 'function' || !d.alive) return
    const was = (d.yt as any).scanState?.(SCAN_KIND) as { running: boolean; done: number; handle: any } | null
    // what GEM Shell read while GEM YT wasn't on screen: from its cache
    if (was && was.done > 0) {
      for (const c of neverRead()) {
        const r = await d.yt.read('channel-videos', { channel: channelParam(c)! }, { cachedOnly: true } as any)
        if (!d.alive) return
        if (r.ok) d.takeChannelRead(c, r.items, r.at, d.LATER)
      }
    }
    const todo = neverRead()
    if (!todo.length) { if (was?.running) listenScan(was.handle); else scanInfo.value = null; return }
    const h = (d.yt as any).scan('channel-videos', todo.map(c => ({ channel: channelParam(c)! })), { kind: SCAN_KIND, title: 'Scanning your channels' })
    if (!h?.ok) { console.warn('[GEM YT] the channels can’t be scanned here', h?.error); return }
    if (!was?.running) {
      const mins = Math.max(1, Math.round(todo.length * 18 / 60))
      d.snack(`GEM YT is reading your ${todo.length} channel${todo.length === 1 ? '' : 's'} once, in the background (about ${mins} min). It goes on when GEM YT is closed; pause or stop it in the operations tray.`)
    }
    listenScan(h)
  }

  /**
   * 0.3.8: what was just read first (newest), then what was already known and isn't in it (older videos read with More
   * videos before, or remembered): a rack read again doesn't lose a department's older videos. DEEP_KEEP at most.
   */
  function merged(fresh: Video[], known: Video[] | undefined): Video[] {
    if (!known?.length) return fresh
    const ids = new Set(fresh.map(v => v.id))
    return [...fresh, ...known.filter(v => !ids.has(v.id))].slice(0, DEEP_KEEP)
  }
  return { SCAN_KIND, scanInfo, scanChannels, merged, get scanOff() { return scanOff }, set scanOff(v: typeof scanOff) { scanOff = v } }
}
