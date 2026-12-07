// widgets/media-library/useTmdbMatching.ts
//
// Optional TMDB metadata: the token (kept by GEM Shell as a protected secret: this widget only
// names it), matching the whole library or one title, and the matched records kept by media path
// in the 'tmdb-metadata' document so later scans restore them without a request.
// 0.12.0: a run is a background job (entry.ts `jobs.tmdb`, its card TmdbCard.vue): it goes on while the Video Club is
// off screen, and the card's Stop ends it after the batch it's on (what was matched is kept; the rest at the next
// scan or "Refresh matches").
// CHANGED (0.19.0, 2026-12-06, Guillaume: the job was sometimes missing off screen, sometimes doubled): the run is its
// job's, in a worker (tmdb-worker.ts), one for the whole Video Club wherever it's placed (scope 'widget'); it saves
// what it matches itself. Asked while it runs (a new scan), it does one more pass after this one. Every copy on screen
// follows it (TmdbMessage): shows each batch and imports its artwork. This copy's own changes to the document (a scan's
// file notes, one title matched by hand) are written as patches: to the worker while it runs, else straight here.
import { onBeforeUnmount, ref, type Ref } from 'vue'
import type { WidgetJob, WidgetSecrets } from 'gexplorer/widgets'
import type { MovieItem } from './movie-types'
import { errorText, type LibraryContext } from './context'
import type { Covers } from './useCovers'
import type { MetadataEdits } from './useMetadataEdits'
import { bundleMovieExtras, flattenLibraryExtras } from './media'
import { videoFingerprint, type ScannedVideo } from './scanner'
import {
  applyPersistedTmdbMetadata, diagnoseTmdbItem, enrichWithTmdb, persistedTmdbMetadata,
  TMDB_SECRET_HOSTS, TMDB_SECRET_NAME,
  type PersistedTmdbMetadata, type TmdbProgress,
} from './tmdb'
import {
  applyTmdbPatch, PARSER_VERSION, patchOfResults, readTmdbStore, saveTmdbPatch, TMDB_JOB, TMDB_METADATA_STORE,
  TMDB_PROGRESS_CELL, TMDB_STATE_CELL, tmdbJobTitle,
  type TmdbMessage, type TmdbMetadataStore, type TmdbMode, type TmdbParams, type TmdbPatch, type TmdbTotals,
} from './tmdb-job'

// Moved to tmdb-job.ts (0.19.0): the worker shares them; still exported from here
export { TMDB_JOB, TMDB_PROGRESS_CELL, TMDB_STATE_CELL }

type SecretStatus = Awaited<ReturnType<WidgetSecrets['status']>>
export type TmdbState = 'idle' | 'matching' | 'ready' | 'error'

function plural(count: number, one: string, many = `${one}s`): string {
  return `${count.toLocaleString()} ${count === 1 ? one : many}`
}

/** A plain copy: Vue's reactive objects can't be sent to a worker. */
function plain<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

export function useTmdbMatching(ctx: LibraryContext, covers: Covers, edits: MetadataEdits) {
  const { sdk, items } = ctx
  const records = ref<Record<string,PersistedTmdbMetadata>>({})
  let misses = new Set<string>()
  let fingerprints: Record<string,string> = {}
  const secret = ref<SecretStatus>({ set:false })
  const secretBusy = ref(false)
  const queryBusy = ref(false)
  // Transient (0.14.1): a run doesn't outlive GEM Shell (a "matching" saved for the next start would block every new one)
  const cell = <T,>(key: string, initial: T): Ref<T> => ctx.life?.persistRef<T>(key, initial, { transient: true }) ?? ref(initial) as Ref<T>
  const state = cell<TmdbState>(TMDB_STATE_CELL, 'idle')
  const progress = cell<TmdbProgress | null>(TMDB_PROGRESS_CELL, null)
  const message = ref('')

  /** The document as this copy knows it, with a patch on it. */
  function takePatch(change: TmdbPatch) {
    const doc = applyTmdbPatch({ version:1, records:records.value, misses:[...misses], fingerprints, parser:PARSER_VERSION }, change)
    records.value = doc.records
    misses = new Set(doc.misses)
    fingerprints = doc.fingerprints ?? {}
  }

  /**
   * CHANGED (0.19.0): this copy's change to 'tmdb-metadata', written as a patch: to the matching's worker while it runs
   * (one writer at a time), else straight to the document (read, patched, written: what another wrote stays).
   */
  async function writeStore(change: TmdbPatch) {
    const worker = sdk?.jobs?.().current(TMDB_JOB)?.worker
    if (worker?.alive) {
      try { await worker.call('patch', plain(change)); return } catch { /* it just ended: saved here */ }
    }
    if (!sdk?.configRead || !sdk.configWrite) return
    await saveTmdbPatch({ configRead:sdk.configRead, configWrite:sdk.configWrite }, change)
  }

  /** CHANGED (0.19.0): read again on every mount (the worker saved what it matched while the Video Club was away). */
  async function load() {
    if (sdk?.configRead) {
      try {
        const doc = readTmdbStore(await sdk.configRead<TmdbMetadataStore>(TMDB_METADATA_STORE))
        records.value = doc.records
        // Misses found by an older parser get one more chance (Batman Beyond, 2026-10-26): readTmdbStore drops them
        misses = new Set(doc.misses)
        fingerprints = doc.fingerprints ?? {}
      } catch (error) {
        console.warn('[Media Library] Could not load saved TMDB metadata:', error)
      }
    }
    // A run still going (its job, from this copy or another): this copy follows it
    follow()
  }

  /**
   * A scan's files against what was matched: a file replaced since (another size or date) loses its
   * record and miss, so it is matched again. Files seen for the first time are only noted.
   */
  async function noteScanned(videos: ScannedVideo[]) {
    const change: Required<TmdbPatch> = { records:{}, misses:{}, fingerprints:{} }
    let forgot = 0
    let noted = false
    for (const video of videos) {
      const now = videoFingerprint(video)
      const before = fingerprints[video.path]
      if (before === now) continue
      if (before && (records.value[video.path] || misses.has(video.path))) {
        change.records[video.path] = null
        change.misses[video.path] = false
        forgot += 1
      }
      change.fingerprints[video.path] = now
      noted = true
    }
    if (!noted) return
    takePatch(change)
    if (forgot) console.info(`[Media Library] ${forgot} replaced ${forgot === 1 ? 'file' : 'files'} will be matched again.`)
    try { await writeStore(change) } catch (error) { console.warn('[Media Library] Could not save TMDB file notes:', error) }
  }

  /** Scanned items TMDB already failed to recognize are marked as looked up. */
  function markMisses(list: MovieItem[]): MovieItem[] {
    return misses.size ? list.map(item => item.path && !item.tmdbMatchAttempted && misses.has(item.path) ? { ...item, tmdbMatchAttempted:true } : item) : list
  }

  /** A scan restored matches from the saved records (count), or the whole library from the lifecycle cache. */
  function noteRestored(count: number | 'cache') {
    if (state.value === 'matching') return   // a run going on: its progress shows
    if (count === 'cache' || count > 0) {
      state.value = 'ready'
      message.value = count === 'cache'
        ? 'Restored the current library from the lifecycle cache.'
        : `${count} TMDB ${count === 1 ? 'match' : 'matches'} restored from cache.`
    } else if (state.value === 'ready') {
      state.value = 'idle'
      message.value = ''
    }
  }

  /** The item as the provider sees it: earlier matches applied, the user's edits left out. */
  function providerBase(item: MovieItem): MovieItem {
    const withoutLocalFlag = item.localMetadataOverride ? { ...item, localMetadataOverride:false } : item
    return item.path ? applyPersistedTmdbMetadata(withoutLocalFlag, records.value[item.path]) : withoutLocalFlag
  }

  const canMatch = () => !!sdk?.networkFetch && secret.value.set && state.value !== 'matching'

  function summary(totals: TmdbTotals, fresh: boolean, images: number): string {
    return [
      `${plural(totals.matched, fresh ? 'new title' : 'title')} matched`,
      totals.unmatched ? `${totals.unmatched.toLocaleString()} not recognized` : '',
      totals.failed ? `${totals.failed.toLocaleString()} to retry later` : '',
      images ? plural(images, 'image') : '',
    ].filter(Boolean).join(' · ')
  }

  // ── Following the run (0.19.0) ─────────────────────────────────────────────────────────────────────────────────

  /** The run this copy follows (its messages shown here), and the end of the following. */
  let following: { job: WidgetJob; off: () => void; timer: ReturnType<typeof setInterval> } | null = null
  /** This copy's artwork imports, one batch after the other */
  let artwork: Promise<void> = Promise.resolve()
  let imagesThisPass = 0

  /** A batch the worker matched (and saved): shown here, its artwork imported. */
  function takeBatch(list: MovieItem[]) {
    takePatch(patchOfResults(list, persistedTmdbMetadata))
    const byPath = new Map(list.filter(item => item.path).map(item => [item.path!, item]))
    // The TMDB fields on the title as it is now (its artwork, its stills, the user's edits stay)
    items.value = bundleMovieExtras(flattenLibraryExtras(items.value).map(item => {
      const matched = item.path ? byPath.get(item.path) : undefined
      if (!matched) return item
      const record = records.value[item.path!]
      return edits.apply(record ? applyPersistedTmdbMetadata(item, record) : { ...item, tmdbMatchAttempted:true })
    }))
    ctx.sync()
    const shown = items.value
    const revision = ctx.revision()
    artwork = artwork.then(async () => {
      const ids = new Set(flattenLibraryExtras(shown).filter(item => item.path && byPath.has(item.path)).map(item => item.id))
      const result = await covers.hydrateTmdb(flattenLibraryExtras(items.value).filter(item => ids.has(item.id)), revision)
      imagesThisPass += result.imported
    }).catch(error => console.warn('[Media Library] TMDB artwork:', error))
  }

  function tookOutcome(mode: TmdbMode, totals: TmdbTotals, stopped: boolean, error: string | undefined) {
    if (error) {
      message.value = error
      ctx.snack('tmdb', error, 6000)
      return
    }
    void artwork.then(() => {
      const images = imagesThisPass
      imagesThisPass = 0
      message.value = stopped
        ? `Stopped: ${summary(totals, mode === 'new', images)}. The rest at the next scan or "Refresh matches".`
        : summary(totals, mode === 'new', images)
      if (!stopped && (mode === 'all' || totals.matched)) ctx.snack('tmdb', `TMDB matched ${plural(totals.matched, mode === 'new' ? 'new title' : 'title')}.`, 4000)
    })
  }

  /** This copy follows the running match (whichever copy started it): its batches, its progress, its outcome. */
  function follow() {
    const job = sdk?.jobs?.().current(TMDB_JOB) ?? null
    if (following?.job === job && job) return
    unfollow()
    if (!job?.worker?.alive) {
      // Finished while this copy was away (what it matched is in the records just read)
      if (state.value === 'matching') { state.value = 'idle'; message.value = '' }
      progress.value = null
      return
    }
    state.value = 'matching'
    let failed = false
    const off = job.worker.onMessage(raw => {
      const m = raw as TmdbMessage
      if (m.t === 'progress') progress.value = m.progress
      else if (m.t === 'batch') takeBatch(m.items)
      else if (m.t === 'outcome') { failed = !!m.error; tookOutcome(m.mode, m.totals, m.stopped, m.error) }
      else if (m.t === 'finished') ended(failed)
    })
    // Stopped from its card (or ended another way): no message may come, its end is seen here
    const timer = setInterval(() => { if (!job.alive) ended(failed) }, 1000)
    following = { job, off, timer }
  }

  function unfollow() {
    if (!following) return
    following.off()
    clearInterval(following.timer)
    following = null
  }

  function ended(failed: boolean) {
    unfollow()
    progress.value = null
    state.value = failed ? 'error' : 'ready'
  }

  /**
   * CHANGED (0.19.0): the matching is its job's, in a worker (tmdb-worker.ts), one for the whole Video Club. Running
   * already (from any copy): one more pass after it. Resolves true when it was started or queued.
   */
  async function start(params: TmdbParams): Promise<boolean> {
    const jobs = sdk?.jobs?.()
    if (!jobs) return false
    const sent = plain(params)
    const running = jobs.current(TMDB_JOB)
    if (running?.worker?.alive) {
      try { await running.worker.call('again', sent) } catch (error) { console.warn('[Media Library] the TMDB matching running didn\'t take it', error) }
      follow()
      return true
    }
    let job: WidgetJob
    try { job = jobs.ensure(TMDB_JOB, { title:tmdbJobTitle(0, sent.items.length), params:sent }) } catch (error) {
      console.warn('[Media Library] no background job for TMDB matching', error)
      return false
    }
    if (!job.worker) {
      job.end()
      state.value = 'error'
      message.value = 'TMDB matching needs a newer GEM Shell (one that runs work off its page).'
      return false
    }
    message.value = ''
    imagesThisPass = 0
    follow()
    return true
  }

  /** Matches every scanned title again ("Refresh matches"), in the background. Resolves false when it could not start. */
  async function matchAll(): Promise<boolean> {
    if (!canMatch() || !items.value.length) return false
    return start({ mode:'all', items:flattenLibraryExtras(items.value).map(providerBase) })
  }

  /**
   * Matches only the titles never looked up (new or replaced files): the rest keep their records.
   * Runs right after a scan when TMDB is connected (one more pass when a match is going on). Resolves with the number asked.
   */
  async function matchNew(): Promise<number> {
    if (!sdk?.networkFetch || !secret.value.set) return 0
    const fresh = flattenLibraryExtras(items.value).filter(item => item.path && !item.tmdbMatchAttempted)
    if (!fresh.length) return 0
    return await start({ mode:'new', items:fresh.map(providerBase) }) ? fresh.length : 0
  }

  /** Looks one title up (the candidates are logged to the console for diagnosis). */
  async function matchOne(item: MovieItem, preferArtwork = false) {
    if (!sdk?.networkFetch || !secret.value.set || queryBusy.value) return
    const revision = ctx.revision()
    queryBusy.value = true
    try {
      const attempts = await diagnoseTmdbItem(sdk, item)
      const matched = attempts.find(attempt => attempt.chosen)
      const label = matched?.chosen?.title || matched?.chosen?.name
      if (!matched) {
        message.value = `No TMDB match for ${item.title}. Rename the title to the movie's real name, then try again.`
      } else {
        const current = items.value.find(candidate => candidate.path && candidate.path === item.path) ?? item
        const result = await enrichWithTmdb(sdk, [providerBase(current)])
        if (revision !== ctx.revision()) return
        const providerItem = result.items[0]
        const metadata = providerItem ? persistedTmdbMetadata(providerItem) : undefined
        if (result.matched && providerItem && current.path && metadata) {
          const path = current.path
          const change = patchOfResults([providerItem], persistedTmdbMetadata)
          takePatch(change)
          const applied = edits.apply(providerItem)
          items.value = items.value.map(candidate => candidate.path === path ? applied : candidate)
          await writeStore(change)
          await covers.hydrateTmdb([providerItem], revision)
          if (preferArtwork && providerItem.tmdbPosterPath) await covers.useTmdbPoster(applied)
          ctx.sync()
          state.value = 'ready'
          message.value = `Matched ${label || item.title} (${matched.validation.resultYear || 'year unknown'})${preferArtwork && providerItem.tmdbPosterPath ? ' with its TMDB artwork' : ''}.`
        } else {
          message.value = `TMDB suggested ${label || 'a title'}, but it did not pass the match check.`
        }
      }
      ctx.snack('tmdb-query', message.value, 7000)
    } catch (error) {
      message.value = errorText(error)
      ctx.snack('tmdb-query', `TMDB lookup failed: ${message.value}`, 7000)
    } finally {
      queryBusy.value = false
    }
  }

  async function refreshSecret() {
    if (!sdk?.secrets) { secret.value = { set:false }; return }
    try {
      secret.value = await sdk.secrets().status(TMDB_SECRET_NAME)
    } catch (error) {
      secret.value = { set:false }
      console.warn('[Media Library] Could not read TMDB secret status:', error)
    }
  }

  async function promptSecret() {
    if (!sdk?.secrets || secretBusy.value) return
    secretBusy.value = true
    message.value = ''
    try {
      const result = await sdk.secrets().prompt({ name:TMDB_SECRET_NAME, label:'TMDB API Read Access Token', hosts:[...TMDB_SECRET_HOSTS] })
      if (result.saved) {
        await refreshSecret()
        state.value = 'idle'
        message.value = 'TMDB token saved securely by GEM Shell.'
      }
    } catch (error) {
      state.value = 'error'
      message.value = errorText(error)
    } finally {
      secretBusy.value = false
    }
  }

  async function forgetSecret() {
    if (!sdk?.secrets || secretBusy.value) return
    secretBusy.value = true
    try {
      await sdk.secrets().delete(TMDB_SECRET_NAME)
      await refreshSecret()
      state.value = 'idle'
      message.value = 'TMDB token removed.'
    } catch (error) {
      state.value = 'error'
      message.value = errorText(error)
    } finally {
      secretBusy.value = false
    }
  }

  onBeforeUnmount(unfollow)

  return {
    records, secret, secretBusy, queryBusy, state, progress, message,
    load, noteRestored, noteScanned, markMisses, canMatch, matchAll, matchNew, matchOne, refreshSecret, promptSecret, forgetSecret,
  }
}

export type TmdbMatching = ReturnType<typeof useTmdbMatching>
