// channelList — 0.3.4 / 0.3.6: the channel list (moved from Widget.vue, GEM YT 0.27.0: the same code, what it needs from the rest read through d)
import { addTag, toggleTag as toggleChannel } from '../core/tags'
import { agoShort } from '../core/items'
import { computed } from 'vue'
import type { WidgetSdk } from 'gexplorer/widgets'
import type { Filter, Mode, Saved } from '../core/pages'
import type { Channel, Video } from '../core/items'
import type { ChannelSort, OtherSort } from '../use/channelPage'
import type { Tag, Tags } from '../core/tags'
import type { Info } from '../use/ledger'
import type { Ref, ComputedRef, Reactive } from 'vue'

/** What ChannelList needs from the rest of GEM YT (Widget.vue passes it, read when used). */
export interface ChannelListDeps {
  readonly addMembers: (tid: string, ids: readonly string[]) => void
  readonly byName: ComputedRef<{ id: string; name: string; handle?: string | undefined; avatar?: string | undefined; subscribers?: number | undefined; videos?: number | undefined; verified?: boolean | undefined; description?: string | undefined; }[]>
  readonly channelSort: Ref<ChannelSort, ChannelSort>
  readonly channels: Ref<Channel[]>
  readonly currentTag: ComputedRef<Tag | null>
  readonly filter: Ref<Filter, Filter>
  readonly filterLabel: (f: Filter) => string
  readonly found: (c: Channel) => boolean
  readonly infos: ComputedRef<Map<string, Info>>
  readonly learnSuggestions: (fresh: boolean) => Promise<void>
  readonly loadChannels: (fresh: boolean) => Promise<void>
  readonly loadFeeds: (fresh: boolean) => void
  readonly loadSorted: (c: Channel, sort: OtherSort, level?: number) => Promise<void>
  readonly loadVideos: (c: Channel, fresh: boolean, pictureCount?: number, prio?: number) => Promise<void>
  readonly mode: Ref<Mode>
  readonly now: Ref<number, number>
  readonly openCreator: (id: string) => void
  readonly passes: (c: Channel, f: Filter) => boolean
  readonly picked: Ref<string[], string[]>
  readonly pictures: Reactive<Map<string, string>>
  readonly problem: Ref<{ text: string; action?: 'standard' | 'retry' } | null>
  readonly query: Ref<string, string>
  readonly save: (patch: Partial<Saved>) => void
  readonly scopeIds: ComputedRef<Set<string> | null>
  readonly sdk: WidgetSdk | undefined
  readonly settleOrder: () => void
  readonly showTag: (id: string | null) => void
  readonly sortKey: (sort: OtherSort, id: string) => string
  readonly sorted: Reactive<Map<string, Video[]>>
  readonly sortedLevel: Reactive<Map<string, number>>
  readonly startNaming: (n: NonNullable<{ mode: "new"; channelId?: string | undefined; } | { mode: "rename"; } | null>) => void
  readonly tagsChanged: () => void
  readonly tagsDoc: Ref<{ version: 1; aisles: { id: string; name: string; channels: string[]; out?: string[] | undefined; }[]; }, Tags | { version: 1; aisles: { id: string; name: string; channels: string[]; out?: string[] | undefined; }[]; }>
  readonly toggleIn: (tid: string, channelId: string) => void
  readonly viewedChannel: ComputedRef<Channel | null>
}

export function useChannelList(d: ChannelListDeps) {
  // The channels Show and the search let through, A to Z. Each has a check: in your own aisle, it's in that aisle; in
  // Every channel, it's picked (the aisle shows only the picked channels; Save as aisle keeps them). The row itself
  // goes to the channel's rack. 0.3.6: the list's own filter is gone (one filter, Show, for the racks and the list).
  function setPicked(ids: string[]) {
    d.picked.value = ids
    d.save({ picked: ids })
    d.settleOrder()
  }
  function togglePick(id: string) {
    setPicked(d.picked.value.includes(id) ? d.picked.value.filter(x => x !== id) : [...d.picked.value, id])
  }
  /** The pick kept as an aisle (named at once: its name box opens). */
  function savePick() {
    const made = addTag(d.tagsDoc.value, 'Picked channels')
    if (!made) return
    for (const id of d.picked.value) toggleChannel(d.tagsDoc.value, made.id, id)
    d.tagsChanged()
    setPicked([])
    d.showTag(made.id)
    d.startNaming({ mode: 'rename' })
  }
  const listed = () => d.byName.value.filter(c => d.passes(c, d.filter.value) && d.found(c))
  let listMenu: { close(): void } | null = null
  function openChannelList(ev: MouseEvent) {
    const ui = (d.sdk as any)?.ui?.()
    if (!ui?.openMenu) return
    const btn = ev.currentTarget as HTMLElement
    const rows = () => {
      const a = d.currentTag.value
      const list = listed()
      const narrowed = d.filter.value !== 'all' || !!d.query.value.trim()
      const inIt = (id: string) => (a ? a.channels.includes(id) : d.picked.value.includes(id))
      const head = { type: 'header', label: a ? `✓ in “${a.name}” · ${list.length} shown` : `✓ picked: Creators shows only those · ${list.length} shown` }
      const extra: unknown[] = []
      if (a) {
        const missing = list.filter(c => !inIt(c.id)).length
        if (narrowed && missing) extra.push({ id: '__addall', label: `Put these ${missing} in “${a.name}”`, icon: '✓' })
      } else {
        if (d.picked.value.length) extra.push({ id: '__save', label: `Save the ${d.picked.value.length} picked as a tag…`, icon: '＋' }, { id: '__clear', label: 'Clear the pick', icon: '✕' })
        if (narrowed && list.length) extra.push({ id: '__make', label: `Make a tag of these ${list.length}`, detail: `“${suggestedName()}”`, icon: '＋' })
      }
      if (extra.length) extra.push({ type: 'separator' })
      return [head, ...extra, ...list.map(c => {
        const i = d.infos.value.get(c.id)
        const detail = [c.subscribers !== undefined ? `${compactNum(c.subscribers)} subscribers` : '', i?.latest !== undefined ? agoShort(i.latest, d.now.value) : '', i?.flag ?? '']
          .filter(Boolean).join(' · ')
        const on = inIt(c.id)
        const avatar = c.avatar ? d.pictures.get(c.avatar) : undefined
        return {
          id: c.id, label: c.name, detail: detail || undefined, ...(avatar ? { image: avatar, imageRound: true } : { icon: '◯' }),
          check: 'box', checked: on,
          checkTooltip: a ? (on ? `Take it out of “${a.name}”` : `Put it in “${a.name}”`) : on ? 'Unpick it' : 'Pick it: Creators shows only the picked channels',
        }
      })]
    }
    listMenu = ui.openMenu({
      at: btn, items: rows, label: 'Your channels', checkToggles: 'column',
      onPick: (row: { id: string }) => {
        const list = listed()
        if (row.id === '__make') {
          const made = addTag(d.tagsDoc.value, suggestedName())
          if (!made) return
          for (const c of list) toggleChannel(d.tagsDoc.value, made.id, c.id)
          d.tagsChanged()
          d.query.value = ''
          if (d.filter.value !== 'all') { d.filter.value = 'all'; d.save({ filter: 'all' }) }
          d.showTag(made.id)
          d.startNaming({ mode: 'rename' })
          return
        }
        if (row.id === '__save') { savePick(); return }
        if (row.id === '__clear') { setPicked([]); return }
        if (row.id === '__addall') {
          const a = d.currentTag.value
          if (!a) return
          d.addMembers(a.id, list.map(c => c.id))
          return
        }
        pickChannel(row.id)
      },
      onToggle: (row: { id: string }) => {
        if (d.currentTag.value) d.toggleIn(d.currentTag.value.id, row.id)
        else togglePick(row.id)
      },
      onClose: () => { listMenu = null },
    })
  }
  /** A new aisle's name from what narrowed the list: the topic, the search, else the filter's. */
  function suggestedName(): string {
    const f = d.filter.value
    const n = f.startsWith('topic:') ? f.slice(6) : d.query.value.trim() || d.filterLabel(f)
    return n.charAt(0).toUpperCase() + n.slice(1)
  }
  /** 0.3.5: what the filter and the search hide of the aisle shown (said in the bar, with Show all). */
  const hiddenHere = computed(() => {
    if (d.filter.value === 'all' && !d.query.value.trim()) return 0
    const only = d.scopeIds.value
    const scope = d.channels.value.filter(c => !only || only.has(c.id))
    return scope.length - scope.filter(c => d.passes(c, d.filter.value) && d.found(c)).length
  })
  function showEverything() {
    d.query.value = ''
    if (d.filter.value !== 'all') { d.filter.value = 'all'; d.save({ filter: 'all' }) }
    d.settleOrder()
  }
  const hasMenu = computed(() => !!(d.sdk as any)?.ui?.()?.openMenu)
  const compactNum = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}K` : String(n)).replace('.0', '')

  /** 0.4.0: a channel picked in the list: its videos (1.0: its own page). */
  function pickChannel(id: string) {
    d.openCreator(id)
  }

  /** ⟳: the page shown read again (Creators: every channel again as it's seen). */
  function reloadHere() {
    if (d.mode.value === 'discover') { void d.learnSuggestions(true); return }
    if (d.mode.value === 'feed') { d.loadFeeds(true); return }
    if (d.mode.value === 'channel' && d.viewedChannel.value) {
      const c = d.viewedChannel.value
      const sort = d.channelSort.value
      if (sort !== 'latest') { d.sorted.delete(d.sortKey(sort, c.id)); d.sortedLevel.delete(d.sortKey(sort, c.id)); void d.loadSorted(c, sort) }
      else void d.loadVideos(c, true)
      return
    }
    void d.loadChannels(true)
  }

  function retry() { d.problem.value = null; void d.loadChannels(false) }
  return { setPicked, savePick, openChannelList, hiddenHere, showEverything, hasMenu, reloadHere, retry, get listMenu() { return listMenu }, set listMenu(v: typeof listMenu) { listMenu = v } }
}
