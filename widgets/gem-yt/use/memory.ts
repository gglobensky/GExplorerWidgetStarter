// memory — Memory (0.3.0) (moved from Widget.vue, GEM YT 0.27.0: the same code, what it needs from the rest read through d)
import { computed } from 'vue'
import { LEDGER_DOC, makeMemory, MEMORY_DOC, readLedger, readMemory, surveyNext, SURVEY_PER_DAY, noteSurvey } from '../core/memory'
import { TAGS_DOC, readTags } from '../core/tags'
import { DISCOVER_DOC, readDiscover, noteFeatured, featuredNext } from '../core/discover'
import type { Channel, Video } from '../core/items'
import { channelParam } from '../core/items'
import type { FeaturedChannel, Suggested, Discover } from '../core/discover'
import type { WidgetSdk } from 'gexplorer/widgets'
import type { Mode } from '../core/pages'
import type { Tag, Tags } from '../core/tags'
import type { Ledger } from '../core/memory'
import type { Ref, ComputedRef, ShallowRef, Reactive } from 'vue'
import type { useMoreVideos } from './moreVideos'
import type { useInView } from './inView'

/** What Memory needs from the rest of GEM YT (Widget.vue passes it, read when used). */
export interface MemoryDeps {
  readonly LATER: number
  readonly SCAN_KIND: string
  readonly channelOrder: Ref<Map<string, number> | null>
  readonly channels: Ref<Channel[]>
  readonly currentTag: ComputedRef<Tag | null>
  readonly discoverChanged: () => void
  readonly discoverDoc: Ref<{ version: 1; channels: Record<string, Suggested>; hidden: string[]; featuredRead?: Record<string, number> | undefined; hiddenBy?: { id: string; name: string; }[] | undefined; }, Discover | { version: 1; channels: Record<string, Suggested>; hidden: string[]; featuredRead?: Record<string, number> | undefined; hiddenBy?: { id: string; name: string; }[] | undefined; }>
  readonly explain: (r: { reason: string; error?: string }) => { text: string; action?: 'standard' | 'retry' }
  readonly feeds: Reactive<Map<string, Video[]>>
  readonly followed: ComputedRef<(v: Video) => Channel | undefined>
  readonly inViewLets: ReturnType<typeof useInView>
  readonly ledger: ShallowRef<Ledger, Ledger>
  readonly ledgerVersion: Ref<number, number>
  readonly loadVideos: (c: Channel, fresh: boolean, pictureCount?: number, prio?: number) => Promise<void>
  readonly loading: Ref<boolean, boolean>
  readonly mode: Ref<Mode>
  readonly moreVideosLets: ReturnType<typeof useMoreVideos>
  readonly ordered: ComputedRef<{ id: string; name: string; handle?: string | undefined; avatar?: string | undefined; subscribers?: number | undefined; videos?: number | undefined; verified?: boolean | undefined; description?: string | undefined; }[]>
  readonly pictures: Reactive<Map<string, string>>
  readonly prevVisit: Ref<number | null>
  readonly problem: Ref<{ text: string; action?: 'standard' | 'retry' } | null>
  readonly readNow: Set<string>
  readonly reading: Reactive<Set<string>>
  readonly sdk: WidgetSdk | undefined
  readonly settleOrder: () => void
  readonly surveyId: Ref<string | null>
  readonly tagId: Ref<string | null, string | null>
  readonly tagsDoc: Ref<{ version: 1; aisles: { id: string; name: string; channels: string[]; out?: string[] | undefined; }[]; }, Tags | { version: 1; aisles: { id: string; name: string; channels: string[]; out?: string[] | undefined; }[]; }>
  readonly videos: Reactive<Map<string, Video[]>>
  readonly visitAt: number
  readonly yt: any
}

export function useMemory(d: MemoryDeps) {
  const canSave = !(d.sdk as any)?.inPreview?.()
  const stocking = computed(() => [...d.reading].some(id => id !== d.surveyId.value && !id.startsWith('featured:')))
  let saveTimer2: ReturnType<typeof setTimeout> | null = null
  let ledgerTimer: ReturnType<typeof setTimeout> | null = null

  function ledgerChanged() {
    d.ledgerVersion.value++
    if (!canSave || ledgerTimer) return
    ledgerTimer = setTimeout(() => { ledgerTimer = null; void saveLedger() }, 5000)
  }
  async function saveLedger() {
    if (canSave) await d.sdk?.configWrite?.(LEDGER_DOC, d.ledger.value).catch(err => console.warn('[GEM YT] ledger not saved', err))
  }
  function saveSoon() {
    if (!canSave || saveTimer2) return
    saveTimer2 = setTimeout(() => { saveTimer2 = null; void saveMemory() }, 4000)
  }
  async function saveMemory() {
    if (!canSave || !d.channels.value.length) return
    // 0.4.0: and the banners (Creators) and the suggested channels' avatars (Discover)
    const extra = [...d.channels.value.map(c => d.ledger.value.channels[c.id]?.banner), ...Object.values(d.discoverDoc.value.channels).map(s => s.avatar)].filter((u): u is string => !!u)
    const mem = makeMemory(d.channels.value, d.ordered.value.map(c => c.id), d.videos, d.feeds, d.pictures, Date.now(), d.visitAt, d.moreVideosLets.deepIds, extra)
    await d.sdk?.configWrite?.(MEMORY_DOC, mem).catch(err => console.warn('[GEM YT] racks not remembered', err))
  }

  /** The last session's racks, drawn at once (before anything is read). */
  async function loadMemory() {
    const [rawMem, rawLedger, rawTags, rawDiscover] = await Promise.all([
      d.sdk?.configRead?.(MEMORY_DOC).catch(() => null) ?? null,
      d.sdk?.configRead?.(LEDGER_DOC).catch(() => null) ?? null,
      d.sdk?.configRead?.(TAGS_DOC).catch(() => null) ?? null,
      d.sdk?.configRead?.(DISCOVER_DOC).catch(() => null) ?? null,
    ])
    d.tagsDoc.value = readTags(rawTags)
    d.discoverDoc.value = readDiscover(rawDiscover)
    if (d.tagId.value && !d.currentTag.value) d.tagId.value = null
    d.ledger.value = readLedger(rawLedger)
    d.ledgerVersion.value++
    const mem = readMemory(rawMem)
    if (mem?.visitAt && mem.visitAt < d.visitAt) d.prevVisit.value = mem.visitAt
    if (!mem || d.channels.value.length) return
    d.channels.value = mem.channels
    for (const [id, list] of Object.entries(mem.videos)) d.videos.set(id, list)
    d.moreVideosLets.deepIds = mem.deep ?? []
    for (const [id, list] of Object.entries(mem.feeds)) d.feeds.set(id, list)
    for (const [from, to] of Object.entries(mem.pictures)) d.pictures.set(from, to)
    if (mem.order.length) d.channelOrder.value = new Map(mem.order.map((id, i) => [id, i]))
    d.settleOrder()
  }

  // The background survey: a channel never read (or not for a week) every SURVEY_GAP_MS while GEM YT is open on its
  // racks and nothing else is read, in the aisle's order, at most memory.ts's SURVEY_PER_DAY a day. No pictures.
  // 0.3.4: like a person, not a clock: 45 s to 2 min between reads; when YouTube stops giving its data (a check page,
  // a sign-in wall: two reads in a row without it) the survey pauses an hour.
  const SURVEY_GAP_MS = 45_000
  const SURVEY_SPREAD_MS = 75_000
  const SURVEY_PAUSE_MS = 3600_000
  let surveyTimer: ReturnType<typeof setTimeout> | null = null
  let surveyMisses = 0
  /** The last channel read's refusal (null: it read). */
  let lastMiss: string | null = null
  let alive = true
  let surveyPausedUntil = 0
  let surveyTurn = 0
  /** 0.13.2: featured reads in a row that found no shelf (a warning at FEATURED_NONE_WARN) */
  let featuredNone = 0
  const FEATURED_NONE_WARN = 25
  /** 0.13.0: a channel's featured channels (its home tab's shelf: the rules' channel-featured), noted for Discover. */
  async function readFeatured(c: Channel) {
    const param = channelParam(c)
    if (!param) return
    const key = `featured:${c.id}`
    if (d.reading.has(key)) return
    d.reading.add(key)
    const r = await d.yt.read('channel-featured', { channel: param }, {}).finally(() => d.reading.delete(key))
    // 0.13.2: most channels feature no channel: GEM Shell says "needs-update" (nothing the rules collect on the page).
    // That's an answer (it features none), not YouTube refusing: noted, so the next read is another channel's, and the
    // survey isn't paused. Many in a row (FEATURED_NONE_WARN) may mean YouTube moved its shelf: said once in the console.
    const none = !r.ok && r.reason === 'needs-update'
    lastMiss = r.ok || none ? null : r.reason
    if (!r.ok && !none) {
      console.warn(`[GEM YT] ${c.name}'s featured channels not read: ${r.reason}${r.error ? ` (${r.error})` : ''}`)
      if (r.reason === 'declined' || r.reason === 'busy') d.problem.value = d.explain(r)
      return
    }
    // (0.13.3: GEM Shell answers ok with nothing on this page now (the rules' mayBeEmpty): counted the same way)
    if (none || !(r.ok && r.items.featuredChannel?.length)) {
      if (++featuredNone === FEATURED_NONE_WARN) console.warn(`[GEM YT] ${FEATURED_NONE_WARN} channels in a row feature no channel: if YouTube shows some, its featured shelf moved (run the page analysis tool on channel-home)`)
    } else featuredNone = 0
    const str = (v: unknown) => (typeof v === 'string' ? v : undefined)
    const list: FeaturedChannel[] = (r.ok ? r.items.featuredChannel ?? [] : []).map((x: Record<string, unknown>) => ({
      id: str(x.id) ?? '', name: str(x.name) ?? '', handle: str(x.handle), avatar: str(x.avatar),
      subscribers: typeof x.subscribers === 'number' ? x.subscribers : undefined,
    })).filter((f: FeaturedChannel) => f.id && f.name)
    const isMine = (f: FeaturedChannel) => !!d.followed.value({ id: '', title: '', channelId: f.id, channelHandle: f.handle, channelName: f.name })
    if (noteFeatured(d.discoverDoc.value, { id: c.id, name: c.name }, list, isMine, Date.now())) d.discoverChanged()
    console.info(list.length ? `[GEM YT] ${c.name} features ${list.length} channel(s), ${list.filter(f => !isMine(f)).length} you don’t follow` : `[GEM YT] ${c.name} features no channel`)
  }
  function nextSurvey() {
    if (!alive) return
    surveyTimer = setTimeout(() => { void surveyOne().finally(nextSurvey) }, SURVEY_GAP_MS + Math.random() * SURVEY_SPREAD_MS)
  }
  async function surveyOne() {
    if (Date.now() < surveyPausedUntil) return
    // while GEM Shell scans the channels, the survey waits (one reader at a time; the scan reads what it would)
    if ((d.yt as any)?.scanState?.(d.SCAN_KIND)?.running) return
    // 0.4.0: on any of GEM YT's pages (not in Standard mode)
    // not on a channel's page either: what you opened goes first (and GEM Shell reads one at a time)
    if (d.mode.value === 'standard' || d.mode.value === 'channel' || d.problem.value || d.inViewLets.readsRunning || d.reading.size || d.loading.value || !d.yt) return
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return
    const now = Date.now()
    const order = d.ordered.value.map(c => c.id)
    // 0.13.0: every other turn (or when no channel's videos are due), a channel's featured channels for Discover
    const featuredTurn = surveyTurn++ % 2 === 1
    const id = featuredTurn ? null : surveyNext(d.ledger.value, order, x => d.readNow.has(x) || !channelParam(d.channels.value.find(c => c.id === x)!), now)
    const c = id ? d.channels.value.find(x => x.id === id) : undefined
    if (!c) {
      // the same day's cap as the survey's reads (memory.ts)
      if (d.ledger.value.survey.day === Math.floor(now / 86400_000) && d.ledger.value.survey.count >= SURVEY_PER_DAY) return
      const fid = featuredNext(d.discoverDoc.value, order, x => !channelParam(d.channels.value.find(c => c.id === x)!), now)
      const fc = fid ? d.channels.value.find(x => x.id === fid) : undefined
      if (!fc) return
      noteSurvey(d.ledger.value, now)
      await readFeatured(fc)
    } else {
      noteSurvey(d.ledger.value, now)
      d.surveyId.value = c.id
      try { await d.loadVideos(c, false, 0, d.LATER) } finally { d.surveyId.value = null }
    }
    if (lastMiss === 'no-data' || lastMiss === 'failed' || lastMiss === 'needs-update') {
      if (++surveyMisses >= 2) { surveyPausedUntil = Date.now() + SURVEY_PAUSE_MS; surveyMisses = 0; console.warn(`[GEM YT] YouTube stopped answering the survey (twice: ${lastMiss}): paused for an hour`) }
    } else surveyMisses = 0
  }
  return { canSave, stocking, ledgerChanged, saveLedger, saveSoon, saveMemory, loadMemory, readFeatured, nextSurvey, get lastMiss() { return lastMiss }, set lastMiss(v: typeof lastMiss) { lastMiss = v }, get alive() { return alive }, set alive(v: typeof alive) { alive = v }, get surveyTimer() { return surveyTimer }, set surveyTimer(v: typeof surveyTimer) { surveyTimer = v }, get saveTimer2() { return saveTimer2 }, set saveTimer2(v: typeof saveTimer2) { saveTimer2 = v }, get ledgerTimer() { return ledgerTimer }, set ledgerTimer(v: typeof ledgerTimer) { ledgerTimer = v } }
}
