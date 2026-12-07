// widgets/media-library/scan-worker.ts
//
// The media folders' scan, off GEM Shell's page (0.20.0, 2026-12-06; GEM Shell's workers with `files`).
// CHANGED (0.21.0, 2026-12-07): the scan is a job (scan-job.ts; entry.ts `jobs.scan` with `worker: 'scan'`), its card in
// the operations tray while the Video Club is off screen:
//
//   run(job)       waits for the Video Club's begin(), then scans (scanner.ts's createVideoScan over GEM Shell's
//                  `files`: the Video Club's own Read capability, a denied folder asking as on the page; with
//                  <details>, its Media capability), a step a second: each step posts its progress and the videos it
//                  found (ScanMessage 'step'); 'done' with the result. Stop: it ends after the step it's on.
//   begin(what)    the folders, the previous scan's videos (their details kept when unchanged) and <details> (ScanBegin)
import { files, type WorkerJob } from 'gexplorer/worker'
import { createVideoScan, LISTED_EXTENSIONS, type FolderPort, type MediaProbe } from './scanner.ts'
import { scanLine, type ScanBegin, type ScanMessage } from './scan-job.ts'

/** How long each step reads before it reports */
const STEP_MS = 1000
/** begin() comes right after the job starts: given up after this long */
const BEGIN_WAIT_MS = 30_000

/** FolderPort over GEM Shell's `files` (scanner.ts's sdkFolderPort, from a worker). */
export function filesFolderPort(details: boolean): FolderPort {
  return {
    list: path => files.list(path, { exts:LISTED_EXTENSIONS, showHidden:false, consent:true }),
    ...(details ? { mediaInfo:(paths: string[]) => files.mediaInfo(paths) as Promise<MediaProbe[]> } : {}),
  }
}

let given: ((what: ScanBegin) => void) | null = null
let early: ScanBegin | null = null

export function begin(what: ScanBegin): void {
  if (given) given(what)
  else early = what
}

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
  const scan = createVideoScan(filesFolderPort(what.details), what.roots, what.previous)
  let sent = 0
  while (!job.stopped) {
    const step = await scan.step(STEP_MS, () => job.stopped)
    if (job.stopped) return
    const found = scan.found()
    post({ t:'step', progress:step.progress, found:found.slice(sent) })
    sent = found.length
    const line = scanLine(step.progress)
    job.update({ title:line.text })
    if (line.total) job.progress(line.done, line.total, 'videos')
    else job.progress(null)
    if (step.result) { post({ t:'done', result:step.result }); return }
  }
}
