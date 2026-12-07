// widgets/media-library/tmdb-worker.ts
//
// TMDB matching, off GEM Shell's page (0.19.0, 2026-12-06; GEM Shell's jobs in a worker). entry.ts declares it
// (`compute.tmdb`, the job kind `tmdb` with `worker: 'tmdb'` and `scope: 'widget'`): one run for the whole Video Club,
// wherever it's placed, owned by its job. The job's card, its Stop and its end are GEM Shell's; nothing else ends it
// under a run (it used to: a newer run's job ended by the older one on its way out).
//
//   run(job)    matches job.params.items in batches (one paced TMDB session for the whole run); then, if asked meanwhile
//               (again), one more pass; it ends when nothing more was asked
//   again(p)    a match asked while this one runs (a new scan, "Refresh matches"): one more pass after it
//   patch(p)    the Video Club's own changes to 'tmdb-metadata' while this runs (a scan's file notes, one title matched
//               by hand): saved with ours (one writer at a time)
//
// Each batch is saved (a patch of 'tmdb-metadata', through GEM Shell: store) and posted to the copies on screen, which
// show it and import its artwork (GEM Shell's image cache isn't reachable from here). TmdbMessage.
import { net, store, type WorkerJob } from 'gexplorer/worker'
import { createTmdbSession, enrichWithTmdb, persistedTmdbMetadata, TmdbFatalError, type TmdbPort } from './tmdb.ts'
import {
  mergeTmdbPatches, patchOfResults, queueTmdbParams, saveTmdbPatch, tmdbJobTitle, tmdbPatchSize,
  type TmdbMessage, type TmdbParams, type TmdbPatch, type TmdbStorePort, type TmdbTotals,
} from './tmdb-job.ts'

/** Titles matched, then saved and shown, at a time: a stop keeps what it matched. */
const MATCH_BATCH = 100
const SAVE_EVERY_MS = 1500

const port: TmdbPort = { networkFetch: (url, options) => net.fetch(url, options as any) as any }
const docs: TmdbStorePort = { configRead: <T>(name: string) => store.read<T>(name), configWrite: (name, data) => store.write(name, data) }

let queued: TmdbParams | null = null
let unsaved: TmdbPatch = {}
let saveTimer: ReturnType<typeof setTimeout> | undefined
let saving: Promise<void> = Promise.resolve()

function saveSoon(): void {
  if (saveTimer) return
  saveTimer = setTimeout(() => { saveTimer = undefined; void flush() }, SAVE_EVERY_MS)
}

/** What's changed, saved now (one save at a time, in order). */
function flush(): Promise<void> {
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = undefined }
  saving = saving.then(async () => {
    const patch = unsaved
    if (!tmdbPatchSize(patch)) return
    unsaved = {}
    try { await saveTmdbPatch(docs, patch) } catch (error) {
      // Kept for the next save
      unsaved = mergeTmdbPatches(patch, unsaved)
      console.warn('[Media Library] the TMDB matches were not saved', error)
    }
  })
  return saving
}

export function again(params: TmdbParams): void {
  queued = queueTmdbParams(queued, params)
}

export function patch(p: TmdbPatch): void {
  unsaved = mergeTmdbPatches(unsaved, p)
  saveSoon()
}

export async function run(job: WorkerJob<TmdbParams>): Promise<void> {
  const post = (m: TmdbMessage) => job.post(m)
  job.onStop(() => { void flush() })
  // One paced session for the whole run: each show, season and genre list asked once
  const session = createTmdbSession(port)
  let params: TmdbParams | null = job.params
  try {
    while (params && !job.stopped) {
      const { mode, items } = params
      const totals: TmdbTotals = { matched:0, unmatched:0, failed:0 }
      let error: string | undefined
      job.update({ title:tmdbJobTitle(0, items.length) })
      try {
        for (let start = 0; start < items.length && !job.stopped; start += MATCH_BATCH) {
          const batch = items.slice(start, start + MATCH_BATCH)
          const result = await enrichWithTmdb(port, batch, next => {
            const done = start + next.completed
            job.progress(done, items.length, 'titles')
            job.update({ title:tmdbJobTitle(done, items.length) })
            post({ t:'progress', progress:{ completed:done, total:items.length, title:next.title } })
          }, session, () => job.stopped)
          unsaved = mergeTmdbPatches(unsaved, patchOfResults(result.items, persistedTmdbMetadata))
          await flush()
          totals.matched += result.matched
          totals.unmatched += result.unmatched
          totals.failed += result.failed
          // Only what was asked (a stop leaves the rest as they were)
          post({ t:'batch', items:result.items.filter(item => item.tmdbMatchAttempted) })
        }
      } catch (failure) {
        // The token rejected, or GEM Shell refused (TmdbFatalError): nothing more to ask; anything else: this pass ends
        error = failure instanceof Error ? failure.message : String(failure)
        if (!(failure instanceof TmdbFatalError)) console.warn('[Media Library] TMDB matching stopped:', failure)
      }
      const stats = session.stats()
      console.info(`[Media Library] TMDB pass (${mode}): ${items.length} titles, ${stats.requests} requests so far, ${stats.retries} retried.`)
      post({ t:'outcome', mode, totals, stopped:job.stopped, error })
      if (error || job.stopped) return
      params = queued
      queued = null
    }
  } finally {
    await flush()
    post({ t:'finished' })
  }
}
