// widgets/game-library/online/lookup-worker.ts
//
// The look-up, off GEM Shell's page (0.25.0, 2026-12-06; GEM Shell's jobs in a worker). entry.ts declares it
// (`compute.lookup`, the job kind `lookup` with `worker: 'lookup'` and `scope: 'widget'`): one look-up for the whole
// Game Shop, wherever it's placed, owned by its job. The job's card, its Stop and the end of the job are GEM Shell's;
// nothing else ends it under a run (they used to: a newer run's job ended by the older one's finally).
//
//   run(job)      looks up what's due for job.params (the games, the keys connected, the links); then, if asked meanwhile
//                 (again / takeOver), once more with the newer games; it ends when nothing more was asked
//   again(p)      a look-up asked while this one runs (a new scan, back on screen): one more pass after it, for what's due
//   takeOver(p)   "Look up details again": the pass on stops after the games it's on, and a forced one follows
//   patch(p)      the Game Shop's own changes while this runs: applied here and saved with ours (one writer at a time)
//
// It saves what it finds itself (the Game Shop's documents, through GEM Shell: store), as a patch every 1.5 s and when
// stopped, and posts each game's details, its progress and its outcome to the copies on screen (LookUpMessage).
import { net, store, type WorkerJob } from 'gexplorer/worker'
import { applyDetailsPatch, loadDetails, lookUpDetails, mergePatches, patchSize, saveDetailsPatch, type ConfigPort, type DetailsDoc, type DetailsPatch } from './details.ts'
import type { FetchPort } from './paced.ts'
import { lookUpTitle, type LookUpMessage, type LookUpParams } from './lookup-job.ts'

const SAVE_EVERY_MS = 1500

const fetchPort: FetchPort = { networkFetch: (url, options) => net.fetch(url, options as any) }
const docsPort: ConfigPort = { configRead: <T>(name: string) => store.read<T>(name), configWrite: (name, data) => store.write(name, data) }

let queued: LookUpParams | null = null
let takeover = false
/** The document as this run knows it (the next pass's due games are read from it) */
let doc: DetailsDoc | null = null
/** What's changed and not saved yet */
let unsaved: DetailsPatch = { games: {} }
let saveTimer: ReturnType<typeof setTimeout> | undefined
let saving: Promise<void> = Promise.resolve()

function saveSoon(): void {
  if (saveTimer) return
  saveTimer = setTimeout(() => { saveTimer = undefined; void flush() }, SAVE_EVERY_MS)
}

/** What's changed, saved now (one save at a time, in order) */
function flush(): Promise<void> {
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = undefined }
  saving = saving.then(async () => {
    const patch = unsaved
    if (!patchSize(patch)) return
    unsaved = { games: {} }
    try { await saveDetailsPatch(docsPort, patch) } catch (e) {
      // Kept for the next save
      unsaved = mergePatches(patch, unsaved)
      console.warn('[game-library] the details were not saved', e)
    }
  })
  return saving
}

export function again(params: LookUpParams): void {
  queued = params
}

export function takeOver(params: LookUpParams): void {
  queued = { ...params, force: true }
  takeover = true
}

export function patch(p: DetailsPatch): void {
  if (doc) applyDetailsPatch(doc, p)
  unsaved = mergePatches(unsaved, p)
  saveSoon()
}

export async function run(job: WorkerJob<LookUpParams>): Promise<void> {
  const post = (m: LookUpMessage) => job.post(m)
  job.onStop(() => { void flush() })
  let params: LookUpParams | null = job.params
  try {
    while (params && !job.stopped) {
      const pass = params
      takeover = false
      // Fresh from what's saved (another writer's games), with what's still to save on it
      doc = applyDetailsPatch(await loadDetails(docsPort), unsaved)
      const outcome = await lookUpDetails(fetchPort, pass.games, doc, {
        sgdb: pass.sgdb,
        igdb: pass.igdb,
        links: pass.links,
        force: pass.force,
        onDetails: (id, d) => {
          doc!.games[id] = d
          unsaved = mergePatches(unsaved, { games: { [id]: d } })
          saveSoon()
          post({ t: 'details', id, details: d })
        },
        stopped: () => job.stopped || takeover,
        onProgress: (done, total) => {
          if (total) {
            job.progress(done, total, 'games')
            job.update({ title: lookUpTitle(done, total) })
          } else job.progress(null)
          post({ t: 'progress', done, total, force: !!pass.force })
        },
      })
      await flush()
      post({ t: 'outcome', outcome, force: !!pass.force, stopped: job.stopped })
      if (job.stopped) return
      params = queued
      queued = null
    }
  } finally {
    await flush()
    post({ t: 'finished' })
  }
}
