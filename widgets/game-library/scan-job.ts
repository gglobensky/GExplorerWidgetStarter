// widgets/game-library/scan-job.ts
//
// NEW (0.27.0, 2026-12-07, Guillaume: every ongoing operation one click away; show what's found as it comes): the
// scan as a job (entry.ts `jobs.scan`, its card ScanCard.vue), run in its worker (scan-worker.ts `run`). Its card shows
// while the Game Shop is off screen; Stop ends it (what was found so far stays on the shelves). The worker tells the
// copy that started it what it found after each store (ScanMessage 'partial'), so the shelves fill as it goes.
//
// The settings and the installed programs aren't the job's params (GEM Shell keeps a job's params small): the Game Shop
// hands them over with the worker's `begin` call, at once.
import type { AppsAnswer } from './scan-worker.ts'
import type { ScanPartial, ScanResult, ScanSettings } from './scan.ts'

export const SCAN_JOB = 'scan'
/** Where the scan is (the card reads it first, then follows the worker): stage done, stages, the store being read */
export const SCAN_PROGRESS_CELL = 'game-library.scanProgress'

export type ScanBegin = { settings: ScanSettings; apps: AppsAnswer }
export type ScanProgressNote = { stage: number; stages: number; store: string }

export type ScanMessage =
  | { t: 'partial'; scan: ScanPartial; progress: ScanProgressNote }
  | { t: 'done'; scan: ScanResult }

/** "Looking in Epic" */
export const scanTitle = (p: ScanProgressNote | null) => (p && p.store ? `Looking for games: ${p.store}` : 'Looking for games')
