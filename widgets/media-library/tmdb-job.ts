// widgets/media-library/tmdb-job.ts
//
// NEW (0.19.0, 2026-12-06, Guillaume: the libraries' jobs were sometimes missing off screen, sometimes doubled): TMDB
// matching runs in its job's worker (tmdb-worker.ts), one for the whole Video Club wherever it's placed (entry.ts:
// `jobs.tmdb`, `worker: 'tmdb'`, `scope: 'widget'`). What the page and the worker share: the job's params, the
// worker's messages, and the 'tmdb-metadata' document written as patches, so neither writer undoes the other.
import type { MovieItem } from './movie-types'
import type { PersistedTmdbMetadata, TmdbProgress } from './tmdb'

export const TMDB_JOB = 'tmdb'
export const TMDB_STATE_CELL = 'media-library.tmdb-state'
export const TMDB_PROGRESS_CELL = 'media-library.tmdb-progress'
export const TMDB_METADATA_STORE = 'tmdb-metadata'
/** 2: series in folders ("Season 1, Episode 01", "Show Season One (1999)", "Ep 05", show extras). */
export const PARSER_VERSION = 2

/**
 * The 'tmdb-metadata' document.
 * misses: paths TMDB was asked about without a match (not asked again by a scan; their extras stay grouped).
 * fingerprints: each matched or missed file's size and date when it was asked about: a replaced file is asked again.
 * parser: the file-name parser the misses were found with; a newer one (better at series) asks them once more.
 */
export type TmdbMetadataStore = {
  version:1
  records:Record<string,PersistedTmdbMetadata>
  misses?:string[]
  fingerprints?:Record<string,string>
  parser?:number
}

/** A change to the document: a record set (null: taken out), a miss noted (false: no longer), a file's fingerprint. */
export type TmdbPatch = {
  records?:Record<string,PersistedTmdbMetadata | null>
  misses?:Record<string,boolean>
  fingerprints?:Record<string,string>
}

/** all: every title again ("Refresh matches"); new: the titles never looked up (after a scan). */
export type TmdbMode = 'all' | 'new'
/** The job's params: the titles to match (as TMDB should see them: earlier matches on, the user's edits off). */
export type TmdbParams = { mode:TmdbMode; items:MovieItem[] }
export type TmdbTotals = { matched:number; unmatched:number; failed:number }

/** What the worker tells the Video Club's copies on screen. */
export type TmdbMessage =
  | { t:'progress'; progress:TmdbProgress }
  | { t:'batch'; items:MovieItem[] }
  | { t:'outcome'; mode:TmdbMode; totals:TmdbTotals; stopped:boolean; error?:string }
  | { t:'finished' }

/** The card's title: "TMDB matches · 12 of 340". */
export function tmdbJobTitle(done: number, total: number): string {
  return `TMDB matches · ${Math.min(done, total).toLocaleString()} of ${total.toLocaleString()}`
}

export function emptyTmdbStore(): TmdbMetadataStore {
  return { version:1, records:{}, misses:[], fingerprints:{}, parser:PARSER_VERSION }
}

/** The document as read: a missing or odd one is empty; misses found by an older parser are dropped (asked again). */
export function readTmdbStore(saved: unknown): TmdbMetadataStore {
  const doc = saved as Partial<TmdbMetadataStore> | null | undefined
  if (doc?.version !== 1) return emptyTmdbStore()
  return {
    version:1,
    records:doc.records && typeof doc.records === 'object' ? { ...doc.records } : {},
    misses:Array.isArray(doc.misses) && doc.parser === PARSER_VERSION ? doc.misses.filter(path => typeof path === 'string') : [],
    fingerprints:doc.fingerprints && typeof doc.fingerprints === 'object' ? { ...doc.fingerprints } : {},
    parser:PARSER_VERSION,
  }
}

/** The document with the patch on it (a new object; `doc` is left as it was). */
export function applyTmdbPatch(doc: TmdbMetadataStore, patch: TmdbPatch): TmdbMetadataStore {
  const records = { ...doc.records }
  for (const [path, record] of Object.entries(patch.records ?? {})) {
    if (record) records[path] = record
    else delete records[path]
  }
  const misses = new Set(doc.misses ?? [])
  for (const [path, missed] of Object.entries(patch.misses ?? {})) {
    if (missed) misses.add(path)
    else misses.delete(path)
  }
  return { version:1, records, misses:[...misses], fingerprints:{ ...doc.fingerprints, ...patch.fingerprints }, parser:PARSER_VERSION }
}

/** Two patches as one (`later` wins where both say something). */
export function mergeTmdbPatches(earlier: TmdbPatch, later: TmdbPatch): TmdbPatch {
  return {
    records:{ ...earlier.records, ...later.records },
    misses:{ ...earlier.misses, ...later.misses },
    fingerprints:{ ...earlier.fingerprints, ...later.fingerprints },
  }
}

export function tmdbPatchSize(patch: TmdbPatch): number {
  return Object.keys(patch.records ?? {}).length + Object.keys(patch.misses ?? {}).length + Object.keys(patch.fingerprints ?? {}).length
}

/**
 * What a match (or a miss) changes: the record of each title matched, and which paths TMDB did or didn't recognize.
 * Titles not asked (stopped before them, or failing) change nothing.
 */
export function patchOfResults(items: MovieItem[], record: (item: MovieItem) => PersistedTmdbMetadata | undefined): TmdbPatch {
  const records: Record<string,PersistedTmdbMetadata> = {}
  const misses: Record<string,boolean> = {}
  for (const item of items) {
    if (!item.path || !item.tmdbMatchAttempted) continue
    const metadata = record(item)
    if (metadata) records[item.path] = metadata
    misses[item.path] = item.tmdbId == null
  }
  return { records, misses }
}

/** Where the documents are: sdk.configRead / configWrite on the page, the store relay in the worker. */
export type TmdbStorePort = {
  configRead<T>(name: string): Promise<T | null>
  configWrite(name: string, data: unknown): Promise<unknown>
}

/** Saves a patch: read, patched, written (only what it changes; another writer's changes stay). */
export async function saveTmdbPatch(port: TmdbStorePort, patch: TmdbPatch): Promise<TmdbMetadataStore> {
  const next = applyTmdbPatch(readTmdbStore(await port.configRead<TmdbMetadataStore>(TMDB_METADATA_STORE)), patch)
  await port.configWrite(TMDB_METADATA_STORE, next)
  return next
}

/**
 * Another request for the run going on: one more pass after it. Both together: every title again if either asks,
 * the titles of both (the newer copy of a title wins).
 */
export function queueTmdbParams(queued: TmdbParams | null, next: TmdbParams): TmdbParams {
  if (!queued) return next
  const byPath = new Map<string,MovieItem>()
  for (const item of [...queued.items, ...next.items]) byPath.set(item.path ?? item.id, item)
  return { mode:queued.mode === 'all' || next.mode === 'all' ? 'all' : 'new', items:[...byPath.values()] }
}
