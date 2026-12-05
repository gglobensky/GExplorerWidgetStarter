// topics — 0.3.5: topics and search (moved from Widget.vue, GEM YT 0.27.0: the same code, what it needs from the rest read through d)
import { computed, ref } from 'vue'
import { topicsOf, matches } from '../core/topics'
import type { Filter, SortBy, Saved } from '../core/pages'
import type { Channel, Video } from '../core/items'
import type { Ledger } from '../core/memory'
import type { Ref, ShallowRef, Reactive } from 'vue'

/** What Topics needs from the rest of GEM YT (Widget.vue passes it, read when used). */
export interface TopicsDeps {
  readonly channels: Ref<Channel[]>
  readonly creatorsPart: Ref<{ toTop: () => void; } | null, { toTop(): void; } | { toTop: () => void; } | null>
  readonly filter: Ref<Filter, Filter>
  readonly ledger: ShallowRef<Ledger, Ledger>
  readonly ledgerVersion: Ref<number, number>
  readonly passes: (c: Channel, f: Filter) => boolean
  readonly save: (patch: Partial<Saved>) => void
  readonly settleOrder: () => void
  readonly sortBy: Ref<SortBy, SortBy>
  readonly videos: Reactive<Map<string, Video[]>>
}

export function useTopics(d: TopicsDeps) {
  /** The topics your channels share (from the keywords of the channels read so far). */
  const topics = computed(() => {
    void d.ledgerVersion.value
    const kw = new Map<string, string[]>()
    for (const c of d.channels.value) { const k = d.ledger.value.channels[c.id]?.about?.k; if (k?.length) kw.set(c.id, k) }
    return topicsOf(kw)
  })
  const topicChoices = computed(() => topics.value.map(t => ({ value: `topic:${t.term}` as Filter, label: t.term, count: t.channels.length })))
  const isFilter = (v: unknown): v is Filter => typeof v === 'string' && (FILTERS.some(x => x.value === v) || (/^topic:.{1,40}$/.test(v)))
  const filterLabel = (f: Filter) => FILTERS.find(x => x.value === f)?.label ?? (f.startsWith('topic:') ? `About “${f.slice(6)}”` : f)
  /** Search your channels: name, handle, description, keywords, the titles of the videos known. */
  const query = ref('')
  const haystack = (c: Channel) => {
    const about = d.ledger.value.channels[c.id]?.about
    return [c.name, c.handle, c.description, about?.d, about?.k?.join(' '), ...(d.videos.get(c.id) ?? []).map(v => v.title)].filter(Boolean).join(' \n ')
  }
  const found = (c: Channel) => !query.value.trim() || matches(query.value.trim(), haystack(c))
  const FILTERS: Array<{ value: Filter; label: string }> = [
    { value: 'all', label: 'All channels' },
    { value: 'active', label: 'Posting' },
    { value: 'overdue', label: 'Overdue' },
    { value: 'quiet', label: 'Gone quiet' },
    { value: 'dead', label: 'Inactive (2 years and more)' },
    { value: 'gems', label: 'Hidden gems (under 10K)' },
    { value: 'rising', label: 'Rising (10K to 250K)' },
    { value: 'big', label: 'Big (250K and up)' },
    { value: 'unknown', label: 'Not known yet' },
    { value: 'encouraged', label: '💛 Encouraged' },
  ]
  const filterCounts = computed(() => new Map([...FILTERS.map(f => [f.value, d.channels.value.filter(c => d.passes(c, f.value)).length] as const), ...topicChoices.value.map(t => [t.value, t.count] as const)]))
  function setSort(ev: Event) {
    d.sortBy.value = (ev.target as HTMLSelectElement).value as SortBy
    d.save({ sortBy: d.sortBy.value })
    toStart()
  }
  /** 0.3.7: back to the start (Creators' first tile). */
  function toStart() {
    d.creatorsPart.value?.toTop()
  }
  function setFilter(ev: Event) {
    d.filter.value = (ev.target as HTMLSelectElement).value as Filter
    d.save({ filter: d.filter.value })
    d.settleOrder()
  }
  return { topics, topicChoices, isFilter, filterLabel, query, found, FILTERS, filterCounts, setSort, toStart, setFilter }
}
