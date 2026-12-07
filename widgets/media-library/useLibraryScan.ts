// widgets/media-library/useLibraryScan.ts
//
// The media folders and their scan: the list of sources (per owner, 'media-sources'), the
// recursive scan (no cap since 2026-10-26), what the previous scans saw ('scan-history': New arrivals), and the
// lifecycle cache that spares a remount from scanning again.
// CHANGED (0.21.0, 2026-12-07, Guillaume): the scan is a job in its worker (scan-job.ts, scan-worker.ts), its card in
// the operations tray while the Video Club is off screen; the shelves fill with what's found as it comes (a first scan:
// a rescan keeps the shelves it has); a scan still running when the Video Club comes back is followed, one that ended
// meanwhile taken from its cell. On the page as before where GEM Shell has no jobs in a worker.
import { onBeforeUnmount, ref, type Ref } from 'vue'
import type { WidgetJob } from 'gexplorer/widgets'
import type { MovieItem } from './movie-types'
import { copyItems, errorText, type LibraryContext } from './context'
import { bundleMovieExtras, createScannedLibrary, flattenLibraryExtras } from './media'
import { loadScanHistory, mediaPathKey, mergeScanHistory, saveScanHistory } from './scan-history'
import { scanVideoSources, type ScannedVideo, type ScanProgress, type ScanResult } from './scanner'
import { SCAN_DONE_CELL, SCAN_FOUND_CELL, SCAN_JOB, SCAN_PROGRESS_CELL, scanLine, type ScanBegin, type ScanDone, type ScanFound, type ScanMessage } from './scan-job'
import { loadMediaSources, saveMediaSources } from './sources'
import type { Covers } from './useCovers'
import type { MetadataEdits } from './useMetadataEdits'
import type { TmdbMatching } from './useTmdbMatching'
import { restorePersistedTmdbMetadata } from './tmdb'

export type ScanState = 'idle' | 'scanning' | 'ready' | 'error'

/** 0.21.0: the shelves rebuilt from what's found at most this often (a big library's first scan) */
const SHOW_FOUND_MS = 2000

/** A plain copy (Vue's reactive objects can't be sent to a worker) */
const plain = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T

export function sourceLabel(path: string): string {
  return path.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || path
}

export function useLibraryScan(ctx: LibraryContext, covers: Covers, edits: MetadataEdits, tmdb: TmdbMatching) {
  const { sdk, items, sources, scanShelf } = ctx
  const state = ref<ScanState>('idle')
  /** 0.21.0: the lifecycle's cells (the same across remounts; the card reads the progress) */
  const cell = <T,>(key: string, initial: T): Ref<T> => ctx.life?.persistRef<T>(key, initial, { transient:true }) ?? ref(initial) as Ref<T>
  const progress = cell<ScanProgress | null>(SCAN_PROGRESS_CELL, null)
  const found = cell<ScanFound | null>(SCAN_FOUND_CELL, null)
  const ended = cell<ScanDone | null>(SCAN_DONE_CELL, null)
  let unmounted = false
  onBeforeUnmount(() => { unmounted = true })
  const warnings = ref<string[]>([])
  const truncated = ref(false)
  const error = ref('')
  let knownPaths = new Set<string>()

  async function loadSources() {
    try {
      sources.value = await loadMediaSources(sdk, ctx.owner, sources.value)
    } catch (failure) {
      console.warn('[Media Library] Could not load saved media sources:', failure)
    }
  }

  async function persistSources() {
    try {
      await saveMediaSources(sdk, ctx.owner, sources.value)
    } catch (failure) {
      console.warn('[Media Library] Could not save media sources:', failure)
      ctx.snack('sources', 'The media folder list could not be saved.', 6000)
    }
  }

  async function loadHistory() {
    try {
      knownPaths = new Set(await loadScanHistory(sdk, ctx.owner))
    } catch (failure) {
      console.warn('[Media Library] Could not load scan history:', failure)
    }
  }

  /** The library's items as the user sees them: custom cover and local edits on top. */
  function decorate(item: MovieItem): MovieItem {
    const local = edits.apply(item)
    const artwork = covers.customArtwork(item.path)
    return artwork ? { ...local, artwork } : local
  }

  /** 0.21.0: the shelves from the videos found so far (a first scan's: no details yet, so no transport streams) */
  let shownAt = 0
  function showFound(videos: readonly ScannedVideo[], now = false) {
    if (!now && Date.now() - shownAt < SHOW_FOUND_MS) return
    shownAt = Date.now()
    const playable = videos.filter(video => video.extension !== '.ts')
    const restored = restorePersistedTmdbMetadata(createScannedLibrary(playable, ['',''], new Map()), tmdb.records.value)
    items.value = bundleMovieExtras(tmdb.markMisses(restored.items).map(decorate))
  }

  /**
   * 0.21.0: follows the scan job: its progress and what it finds into the lifecycle's cells (and onto the shelves when
   * <showing>), its result into the `ended` cell and returned; null when it ended without one (Stop, GEM Shell closing,
   * a crash). Not tied to this mount: off screen the cells still fill, and the next mount takes the result.
   */
  function followScan(job: WidgetJob, revision: number, key: string, showing: boolean): Promise<ScanResult | null> {
    return new Promise(resolve => {
      let settle = (_: ScanResult | null) => {}
      const off = job.worker!.onMessage(raw => {
        const m = raw as ScanMessage
        if (m.t === 'step') {
          progress.value = m.progress
          const so = found.value?.sourceKey === key ? found.value.videos : []
          found.value = { sourceKey:key, videos:m.found.length ? so.concat(m.found) : so }
          if (showing && !unmounted && revision === ctx.revision()) showFound(found.value.videos)
        } else if (m.t === 'done') {
          ended.value = { sourceKey:key, result:m.result }
          settle(m.result)
        }
      })
      const timer = setInterval(() => { if (!job.alive || !job.worker?.alive) settle(null) }, 500)
      settle = value => { off(); clearInterval(timer); resolve(value) }
    })
  }

  /** 0.21.0: the scan as a job (a newer one ends the one running); null when GEM Shell has no jobs in a worker */
  async function scanByJob(revision: number, key: string, previous: ScannedVideo[]): Promise<{ result: ScanResult | null } | null> {
    const jobs = sdk?.jobs?.()
    if (!jobs) return null
    jobs.current(SCAN_JOB)?.end()
    let job: WidgetJob
    try { job = jobs.ensure(SCAN_JOB, { title:scanLine(null).text }) } catch (failure) { console.warn('[Media Library] no job for the scan', failure); return null }
    if (!job.worker) { job.end(); return null }
    found.value = { sourceKey:key, videos:[] }
    ended.value = null
    const following = followScan(job, revision, key, !previous.length)
    const begin: ScanBegin = { roots:plain(sources.value), previous:plain(previous), details:!!sdk?.mediaInfo }
    try { await job.worker.call('begin', begin) } catch (failure) {
      console.warn("[Media Library] the scan's job didn't start", failure)
      job.end()
      return null
    }
    return { result:await following }
  }

  /** The scan's result on the shelves: matched titles, New arrivals, the history, the lifecycle cache. */
  async function finishScan(revision: number, key: string, result: ScanResult): Promise<boolean> {
    await tmdb.noteScanned(result.videos)
    if (revision !== ctx.revision()) return false
    const discovered = new Set(result.videos.map(video => mediaPathKey(video.path)).filter(path => !knownPaths.has(path)))
    const restored = restorePersistedTmdbMetadata(createScannedLibrary(result.videos, ['',''], new Map()), tmdb.records.value)
    items.value = bundleMovieExtras(tmdb.markMisses(restored.items).map(item => {
      const decorated = decorate(item)
      return decorated.path ? { ...decorated, newArrival:discovered.has(mediaPathKey(decorated.path)) } : decorated
    }))
    tmdb.noteRestored(restored.restored)
    const history = mergeScanHistory(knownPaths, result.videos.map(video => video.path), !result.truncated && !result.warnings.length)
    knownPaths = new Set(history)
    try {
      await saveScanHistory(sdk, ctx.owner, history)
    } catch (failure) {
      console.warn('[Media Library] Could not save scan history:', failure)
    }
    if (revision !== ctx.revision()) return false
    warnings.value = result.warnings
    truncated.value = result.truncated
    state.value = 'ready'
    progress.value = null
    found.value = null
    scanShelf.value = {
      sourceKey:key,
      videos:result.videos.map(video => ({ ...video, probe:video.probe ? { ...video.probe } : undefined })),
      items:copyItems(items.value),
      warnings:[...result.warnings],
      truncated:result.truncated,
    }
    void covers.hydratePreferred(result.videos, revision)
    return true
  }

  /**
   * Scans the sources. Without `force`: a scan that ended while the Video Club was away is taken, one still running is
   * followed (0.21.0), else the lifecycle cache of the same sources is used when there is one.
   */
  async function scan(force = false): Promise<boolean> {
    const revision = ctx.nextRevision()
    covers.resetForScan()
    warnings.value = []
    truncated.value = false
    error.value = ''
    if (!sources.value.length || !sdk?.openListing) {
      items.value = []
      scanShelf.value = null
      state.value = 'idle'
      return false
    }
    const key = ctx.sourceKey()
    const cached = scanShelf.value
    try {
      if (!force) {
        // 0.21.0: ended off screen: its result, now
        const waiting = ended.value
        if (waiting?.sourceKey === key) {
          ended.value = null
          state.value = 'scanning'
          return await finishScan(revision, key, waiting.result)
        }
        // 0.21.0: still running (the Video Club was away): followed, its finds on the shelves meanwhile
        const running = sdk.jobs?.().current(SCAN_JOB)
        if (running?.worker?.alive && found.value?.sourceKey === key) {
          state.value = 'scanning'
          const showing = !(cached?.sourceKey === key && cached.videos.length)
          if (showing) showFound(found.value.videos, true)
          else restoreCached(cached!, revision)
          state.value = 'scanning'
          const result = await followScan(running, revision, key, showing)
          if (revision !== ctx.revision() || unmounted) return false
          if (!result) return stoppedScan(cached?.sourceKey === key)
          ended.value = null
          return await finishScan(revision, key, result)
        }
        if (cached?.sourceKey === key) {
          restoreCached(cached, revision)
          return true
        }
      }
      // The shelves stay up while the folders are read again (a rescan of a big library takes a while).
      const previous = cached?.sourceKey === key ? cached.videos : []
      if (!previous.length) items.value = []
      state.value = 'scanning'
      progress.value = { phase:'folders', folders:0, videos:0, current:sources.value[0] }
      const onProgress = (next: ScanProgress) => { if (revision === ctx.revision()) progress.value = next }
      const isCancelled = () => revision !== ctx.revision()
      // 0.21.0: the scan's job (its worker), else on the page as before
      const byJob = await scanByJob(revision, key, previous)
      const result = byJob ? byJob.result : await scanVideoSources(sdk, sources.value, `${ctx.owner}:scan:${revision}`, onProgress, isCancelled, previous)
      if (revision !== ctx.revision()) return false
      // Off screen now: the result waits in its cell for the next mount
      if (unmounted) return false
      if (!result) return stoppedScan(previous.length > 0)
      ended.value = null
      return await finishScan(revision, key, result)
    } catch (failure) {
      if (revision !== ctx.revision()) return false
      error.value = errorText(failure)
      state.value = 'error'
      return false
    }
  }

  /** The last completed scan of these sources, on the shelves again (a remount). */
  function restoreCached(cached: NonNullable<typeof scanShelf.value>, revision: number) {
    // CHANGED (0.19.0): the saved matches on again (TMDB's worker may have matched more while the Video Club was away)
    const restored = restorePersistedTmdbMetadata(flattenLibraryExtras(copyItems(cached.items)), tmdb.records.value)
    items.value = bundleMovieExtras(tmdb.markMisses(restored.items).map(decorate))
    warnings.value = [...cached.warnings]
    truncated.value = cached.truncated
    state.value = 'ready'
    progress.value = null
    if (items.value.some(item => item.metadataSource === 'tmdb')) tmdb.noteRestored('cache')
    void covers.hydratePreferred(cached.videos, revision)
  }

  /**
   * 0.21.0: the scan's job ended without a result (its card's Stop): a first scan's finds stay on the shelves until the
   * next scan (nothing cached: the next open scans again); a rescan leaves the shelves it had.
   */
  function stoppedScan(hadShelves: boolean): boolean {
    if (!hadShelves && found.value) showFound(found.value.videos, true)
    found.value = null
    progress.value = null
    warnings.value = ['The scan was stopped: scan again to see every video.']
    state.value = 'ready'
    return false
  }

  /** Asks for a folder and adds it. Resolves with the folder added, or null. */
  async function addSource(): Promise<string | null> {
    const ui = sdk?.ui?.()
    if (!ui) return null
    const path = await ui.pickFolder({ title:'Add a media source', startIn:sources.value[sources.value.length - 1], access:'read' })
    if (!path || sources.value.some(source => source.toLocaleLowerCase() === path.toLocaleLowerCase())) return null
    sources.value = [...sources.value, path]
    await persistSources()
    ctx.snack('source', `Added ${sourceLabel(path)}. Looking for videos now.`, 3200)
    return path
  }

  async function removeSource(path: string) {
    sources.value = sources.value.filter(source => source !== path)
    await persistSources()
  }

  return { state, progress, warnings, truncated, error, loadSources, loadHistory, scan, addSource, removeSource }
}

export type LibraryScan = ReturnType<typeof useLibraryScan>
