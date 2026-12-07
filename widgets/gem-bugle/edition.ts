import type { BugleItem, BugleSource, WikiDay } from './model'
import { dedupeAndSort, normalizeFeedItems } from './classification.ts'
import { fetchFeed, type NetworkTextFetch } from './feeds.ts'
import { deskById, type DeskContext } from './desks/index.ts'
import type { BrightPick } from './brightside'

// 0.5.0: an edition is fetched from every enabled source at once (4 at a time, each with a time limit), and kept
// (edition-v1 in the Bugle's shared config) so a Bugle opens already printed, then refreshes.

export type Edition = {
  version: 1
  dateKey: string
  printedAt: number
  items: BugleItem[]
  wiki?: WikiDay
  bright?: BrightPick
  /** 0.5.4: each built-in desk's memory (DeskContext.memory) */
  desks?: Record<string, Record<string, unknown>>
}

/** `kept`: the source brought nothing new on purpose (its last stories stay; not a failure); `note` says why. */
export type SourceOutcome = { source: BugleSource; error?: string; count?: number; kept?: boolean; note?: string }

// 0.5.3: as long as GEM Shell's own limit for a web request (30 s), and one more try after a passing failure
const FEED_TIME = 32_000
const DESK_TIME = 40_000
const RETRY_AFTER = 4_000

/** A failure worth one more try: no answer (timed out, offline, refused on the way) or the server's own trouble (5xx). */
export function passing(message: string): boolean {
  if (/\bHTTP 4\d\d\b|asked the Bugle to wait|not a readable|not an RSS|not valid JSON|not a JSON Feed|unreadable|not part of this version/i.test(message)) return false
  return /took too long|timed out|timeout|network error|no such host|refused|reset|unreachable|HTTP 5\d\d|status 0/i.test(message)
}
export const EDITION_LIMIT = 400

function withTime<T>(work: Promise<T>, ms: number, what: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error(`${what} took too long to answer.`)), ms) })
  return Promise.race([work, late]).finally(() => clearTimeout(timer))
}

/** Runs `work` over `values`, at most `limit` at once, in order of results kept by index. */
export async function pool<T, R>(values: readonly T[], limit: number, work: (value: T) => Promise<R>, stop?: () => boolean): Promise<R[]> {
  const results: R[] = new Array(values.length)
  let next = 0
  async function worker(): Promise<void> {
    while (next < values.length) {
      if (stop?.()) return
      const index = next++
      results[index] = await work(values[index])
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, values.length) }, worker))
  return results
}

export async function fetchEdition(
  sources: readonly BugleSource[],
  fetchText: NetworkTextFetch,
  ctx: Omit<DeskContext, 'memory'>,
  stop?: () => boolean,
  memory: Record<string, Record<string, unknown>> = {},
): Promise<{ items: BugleItem[]; wiki?: WikiDay; outcomes: SourceOutcome[] }> {
  let wiki: WikiDay | undefined
  const collected: BugleItem[] = []
  const outcomes = await pool(sources, 4, async (source): Promise<SourceOutcome> => {
    const first = await readSource(source)
    if (!first.error || !passing(first.error) || stop?.()) return first
    await new Promise(resolve => setTimeout(resolve, RETRY_AFTER))
    return readSource(source)
  }, stop)
  return { items: dedupeAndSort(collected, EDITION_LIMIT), ...(wiki ? { wiki } : {}), outcomes: outcomes.filter(Boolean) }

  async function readSource(source: BugleSource): Promise<SourceOutcome> {
    try {
      const desk = deskById(source.desk)
      if (source.desk && !desk) throw new Error('This desk is not part of this version of the Bugle.')
      if (desk) {
        const result = await withTime(desk.load(fetchText, { ...ctx, memory: (memory[desk.id] ??= {}) }), DESK_TIME, source.title)
        if (result.kept) return { source, kept: true, ...(result.note ? { note: result.note } : {}) }
        if (result.wiki) wiki = result.wiki
        collected.push(...normalizeFeedItems(source, result.items))
        return { source, count: result.items.length }
      }
      const feed = await withTime(fetchFeed(fetchText, source.feedUrl), FEED_TIME, source.title)
      const current: BugleSource = {
        ...source,
        title: source.customTitle ? source.title : feed.title || source.title,
        siteUrl: feed.siteUrl ?? source.siteUrl,
      }
      collected.push(...normalizeFeedItems(current, feed.items))
      return { source: current, count: feed.items.length }
    } catch (cause) {
      return { source, error: (cause instanceof Error ? cause.message : 'Could not be read.').slice(0, 300) }
    }
  }
}

const DOCUMENT = 'edition-v1'

function trimmed(item: BugleItem): BugleItem {
  return item.summary && item.summary.length > 600 ? { ...item, summary: `${item.summary.slice(0, 597)}…` } : item
}

export async function loadEdition(read?: <T = any>(name: string) => Promise<T | null>): Promise<Edition | null> {
  if (!read) return null
  try {
    const saved = await read<Edition>(DOCUMENT)
    if (!saved || saved.version !== 1 || !Array.isArray(saved.items) || typeof saved.dateKey !== 'string') return null
    return {
      ...saved,
      items: saved.items.filter(i => i && typeof i.title === 'string' && typeof i.url === 'string' && typeof i.sourceId === 'string'),
    }
  } catch (error) {
    console.warn('[gem-bugle] could not read the kept edition', error)
    return null
  }
}

export async function saveEdition(edition: Edition, write?: (name: string, data: any) => Promise<void>): Promise<void> {
  if (!write) return
  await write(DOCUMENT, { ...edition, items: edition.items.slice(0, EDITION_LIMIT).map(trimmed) })
}
