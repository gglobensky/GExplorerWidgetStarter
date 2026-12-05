// ledger — 0.3.1: what the ledger says (moved from Widget.vue, GEM YT 0.27.0: the same code, what it needs from the rest read through d)
import { computed, ref } from 'vue'
import type { PosterInfo, Channel, Video } from '../core/items'
import { rhythmOf } from '../core/memory'
import type { Filter, SortBy } from '../core/pages'
import type { Ledger } from '../core/memory'
import type { WidgetSettings } from 'gexplorer/widgets'
import type { Ref, ShallowRef, Reactive } from 'vue'

export type Info = PosterInfo & { quiet: boolean; overdue: boolean }

/** What Ledger needs from the rest of GEM YT (Widget.vue passes it, read when used). */
export interface LedgerDeps {
  readonly channels: Ref<Channel[]>
  readonly encouragedIds: Ref<Set<string> & Omit<Set<string>, keyof Set<any>>, Set<string> | (Set<string> & Omit<Set<string>, keyof Set<any>>)>
  readonly ledger: ShallowRef<Ledger, Ledger>
  readonly ledgerVersion: Ref<number, number>
  readonly settings: WidgetSettings | undefined
  readonly time: (iso: string | undefined) => number | undefined
  readonly videos: Reactive<Map<string, Video[]>>
}

export function useLedger(d: LedgerDeps) {
  const MONTH_MS = 30.44 * 24 * 3600_000
  /** 0.4.1: a channel this long without a video is inactive (a ghost on its Creators tile; Show: Inactive). */
  const DEAD_MS = 24 * MONTH_MS
  /** "Quiet after" (Settings): months without a video. */
  const quietMs = computed(() => (Number(d.settings?.values?.quietAfter) || 6) * MONTH_MS)
  /** Now, a little coarse (every 10 min): enough for "3d ago". */
  const now = ref(Date.now())
  const nowTimer = setInterval(() => { now.value = Date.now() }, 600_000)
  const infos = computed(() => {
    void d.ledgerVersion.value
    const out = new Map<string, Info>()
    for (const c of d.channels.value) {
      const r = rhythmOf(d.ledger.value.channels[c.id], now.value)
      const latest = r.last ?? d.videos.get(c.id)?.map(v => d.time(v.published)).find((t): t is number => t !== undefined)
      const quiet = latest !== undefined && now.value - latest > quietMs.value
      const overdue = r.overdue && !quiet
      const months = latest !== undefined ? Math.floor((now.value - latest) / MONTH_MS) : 0
      out.set(c.id, {
        latest, perWeek: quiet ? undefined : r.perWeek, bars: quiet ? undefined : r.bars, quiet, overdue, dim: quiet,
        flag: quiet ? (months >= 24 ? `Quiet ${Math.floor(months / 12)} yr` : `Quiet ${months} mo`) : overdue ? 'Overdue' : undefined,
      })
    }
    return out
  })
  const filter = ref<Filter>('all')
  // 0.3.7: declared here, before the aisle's watchers (they read it at once)
  const sortBy = ref<SortBy>('latest')
  const SORTS: Array<{ value: SortBy; label: string }> = [
    { value: 'latest', label: 'Latest video first' },
    { value: 'name', label: 'A to Z' },
    { value: 'subsDown', label: 'Most subscribers' },
    { value: 'subsUp', label: 'Fewest subscribers' },
    { value: 'rate', label: 'Posting most often' },
  ]
  const passes = (c: Channel, f: Filter): boolean => {
    const i = infos.value.get(c.id)
    const subs = c.subscribers
    switch (f) {
      case 'all': return true
      case 'active': return !!i && i.latest !== undefined && !i.quiet
      case 'overdue': return !!i?.overdue
      case 'quiet': return !!i?.quiet
      // 0.4.1: two years or more without a video (Creators draws them as ghosts)
      case 'dead': return !!i?.quiet && i.latest !== undefined && now.value - i.latest >= DEAD_MS
      case 'gems': return subs !== undefined && subs < 10_000
      case 'rising': return subs !== undefined && subs >= 10_000 && subs < 250_000
      case 'big': return subs !== undefined && subs >= 250_000
      case 'unknown': return !i || i.latest === undefined
      case 'encouraged': return d.encouragedIds.value.has(c.id)   // 0.9.6
    }
    // 0.3.5: a topic: the channel's own keywords have it
    return f.startsWith('topic:') && !!d.ledger.value.channels[c.id]?.about?.k?.includes(f.slice(6))
  }
  return { DEAD_MS, quietMs, now, nowTimer, infos, filter, sortBy, SORTS, passes }
}
