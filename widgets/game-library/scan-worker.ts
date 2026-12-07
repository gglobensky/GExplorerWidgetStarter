// widgets/game-library/scan-worker.ts
//
// The scan, off GEM Shell's page (0.26.0, 2026-12-06; GEM Shell's workers with `files`). entry.ts declares it
// (`compute.scan`); Widget.vue opens it for a scan and ends it after (sdk.workers().open('scan')).
// CHANGED (0.27.0, 2026-12-07): the scan is a job (scan-job.ts, entry.ts `jobs.scan` with `worker: 'scan'`): run(job)
// waits for the Game Shop's `begin` (the settings and the installed programs), then scans, posting what's found after
// each store. steamId stays a plain call (sdk.workers().open('scan')).
//
//   run(job)                  the scan job: after begin(), scanGames with a partial after each store; ends with 'done'
//   begin(what)               the job's settings and installed programs (ScanBegin), handed over by the Game Shop
//   scan(settings, apps)      every store's games (scan.ts's scanGames): the folders read through GEM Shell's `files`
//                             (the Game Shop's own Read capability, its consent and audit), the manifests, Epic's catalog
//                             cache and CurseForge's instances parsed here; Windows' installed programs come from the
//                             page (asked once, as before: they want GEM Shell's prompt)
//   steamId(settings)         the Steam account signed in on this computer (scan.ts's findSteamId)
import { files, type WorkerJob } from 'gexplorer/worker'
import { findSteamId, SCAN_STAGES, scanGames, type AppsPort, type FilePort, type ScanResult, type ScanSettings } from './scan.ts'
import { scanTitle, type ScanBegin, type ScanMessage } from './scan-job.ts'

/** What the page asked of Windows' installed programs: AppsPort.list()'s answer, or none (null). */
export type AppsAnswer = Awaited<ReturnType<AppsPort['list']>> | null

/** FilePort over GEM Shell's `files` (scan.ts's filePortFor, from a worker). */
export const filesPort: FilePort = {
  async list(path) {
    return (await files.list(path)).map(r => ({ name: r.Name, path: r.FullPath, dir: r.Kind === 'dir' }))
  },
  async readText(path, maxBytes = 1024 * 1024) {
    return (await files.readText(path, { maxBytes })).text
  },
  async kind(path) {
    try {
      const v = await files.stat(path)
      return v.ok && v.exists ? (v.isDir ? 'dir' : 'file') : null
    } catch { return null }
  },
  expand: path => files.expand(path),
}

/** The page's answer as a port: the scan asks it up to three times. */
export const appsOf = (answer: AppsAnswer): AppsPort | undefined => (answer ? { list: async () => answer } : undefined)

export function scan(settings: ScanSettings, apps: AppsAnswer): Promise<ScanResult> {
  return scanGames(filesPort, settings, appsOf(apps))
}

export function steamId(settings: ScanSettings): Promise<string | undefined> {
  return findSteamId(filesPort, settings)
}

/** 0.27.0: the job's settings and installed programs: given by begin(), at most this long after the job starts */
const BEGIN_WAIT_MS = 30_000
let given: ((what: ScanBegin) => void) | null = null
let early: ScanBegin | null = null

export function begin(what: ScanBegin): void {
  if (given) given(what)
  else early = what
}

/** A stop seen between stores: the scan gives up there */
class Stopped extends Error {}

export async function run(job: WorkerJob): Promise<void> {
  const what = early ?? await new Promise<ScanBegin | null>(resolve => {
    const timer = setTimeout(() => resolve(null), BEGIN_WAIT_MS)
    given = w => { clearTimeout(timer); resolve(w) }
    job.onStop(() => { clearTimeout(timer); resolve(null) })
  })
  given = null
  early = null
  if (!what || job.stopped) return
  const post = (m: ScanMessage) => job.post(m)
  job.progress(0, SCAN_STAGES.length, 'stores')
  job.update({ title: scanTitle({ stage: 0, stages: SCAN_STAGES.length, store: SCAN_STAGES[0] }) })
  try {
    const scan = await scanGames(filesPort, what.settings, appsOf(what.apps), partial => {
      if (job.stopped) throw new Stopped()
      const progress = { stage: partial.stage, stages: partial.stages, store: SCAN_STAGES[partial.stage] ?? '' }
      job.progress(partial.stage, partial.stages, 'stores')
      job.update({ title: scanTitle(progress) })
      post({ t: 'partial', scan: partial, progress })
    })
    post({ t: 'done', scan })
  } catch (e) {
    if (!(e instanceof Stopped)) throw e
  }
}
