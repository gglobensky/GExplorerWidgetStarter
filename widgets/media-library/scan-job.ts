// widgets/media-library/scan-job.ts
//
// NEW (0.21.0, 2026-12-07, Guillaume: every ongoing operation one click away; show what's found as it comes): the media
// folders' scan as a job (entry.ts `jobs.scan`, its card ScanCard.vue), run in its worker (scan-worker.ts `run`): a big
// library's first scan takes minutes, and goes on off screen with its card (Stop keeps what's found so far on the
// shelves until the next scan). The worker posts its progress and the videos found after each step; the Video Club puts
// them on the shelves as they come. Its result waits in a cell when it ends while the Video Club is away.
//
// The folders and the previous scan's videos aren't the job's params (GEM Shell keeps a job's params small): the Video
// Club hands them over with the worker's `begin` call, at once.
import type { ScannedVideo, ScanProgress, ScanResult } from './scanner'

export const SCAN_JOB = 'scan'
/** Where the scan is (the card reads it first, then follows the worker; the Video Club back on screen too) */
export const SCAN_PROGRESS_CELL = 'media-library.scanProgress'
/** The videos found so far by the running scan, for the folders it scans (sourceKey) */
export const SCAN_FOUND_CELL = 'media-library.scanFound'
/** A scan that ended while the Video Club was off screen: taken when it's back (sourceKey) */
export const SCAN_DONE_CELL = 'media-library.scanDone'

export type ScanBegin = { roots: string[]; previous: ScannedVideo[]; details: boolean }

export type ScanMessage =
  | { t: 'step'; progress: ScanProgress; found: ScannedVideo[] }
  | { t: 'done'; result: ScanResult }

export type ScanFound = { sourceKey: string; videos: ScannedVideo[] }
export type ScanDone = { sourceKey: string; result: ScanResult }

/** The card's and the job's line: "Searching Movies · 1,204 found", "Reading movie details 300 of 1,200" */
export function scanLine(p: ScanProgress | null): { text: string; done: number | null; total: number | null } {
  if (!p) return { text: 'Scanning the media folders', done: null, total: null }
  if (p.phase === 'metadata' && p.total) return { text: 'Reading movie details', done: p.videos, total: p.total }
  const folder = p.current.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || p.current
  return { text: `Searching ${folder || 'the media folders'} · ${p.videos.toLocaleString()} found`, done: null, total: null }
}
