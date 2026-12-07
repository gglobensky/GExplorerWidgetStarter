import type { DeskId, FeedItem, SourceDisplay, SourceSection, WikiDay } from '../model'
import type { NetworkTextFetch } from '../feeds'
import type { Region } from '../region'

/**
 * 0.5.0: what a built-in desk knows when it reads: the day, the reader's region, the time. 0.5.4: `memory`, the desk's
 * own notes, kept with the edition (across restarts and rebuilds): GDELT's last request and how long it was asked to wait.
 */
export type DeskContext = { dateKey: string; region: Region; now: number; memory: Record<string, unknown> }

/**
 * What a desk brings back: stories (like a feed's), and for Wikipedia its day for the inside page. 0.5.4: `kept`, nothing
 * new on purpose (asked too recently, or asked to wait): the edition keeps the desk's last stories, and it isn't a
 * failure (`note` says why, in Sources).
 */
export type DeskResult = { items: FeedItem[]; wiki?: WikiDay; kept?: boolean; note?: string }

/** 0.5.0: a built-in desk: an API the Bugle reads itself (no address for the reader to add, no key). */
export type Desk = {
  id: DeskId
  title: string
  publisher: string
  description: string
  /** Where the reader can see the publisher (the colophon's link). */
  siteUrl: string
  /** The address it reads (shown in the colophon; a desk's `feedUrl`). */
  endpoint: string
  section: SourceSection
  display: SourceDisplay
  load: (fetchText: NetworkTextFetch, ctx: DeskContext) => Promise<DeskResult>
}

export function record(value: unknown): Record<string, any> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, any> : {}
}

export function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

export function text(value: unknown, max = 600): string | undefined {
  if (typeof value !== 'string') return undefined
  const plain = plainText(value).slice(0, max)
  return plain || undefined
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…' }

/** Markup out, a few entities in: for the short HTML some APIs send (Wikipedia's stories). No DOM needed. */
export function plainText(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
      if (code[0] === '#') {
        const n = code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10)
        return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''
      }
      return ENTITIES[code.toLowerCase()] ?? whole
    })
    .replace(/\s+/g, ' ')
    .trim()
}

export function httpsUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  try {
    const url = new URL(value.startsWith('//') ? `https:${value}` : value)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : undefined
  } catch { return undefined }
}

/** The response as JSON, or an error saying what came instead (some APIs answer errors in plain text). */
export async function readJson(fetchText: NetworkTextFetch, url: string, who: string, headers?: Record<string, string>): Promise<unknown> {
  const response = await fetchText(url, headers ? { headers } : undefined)
  const body = await response.text()
  if (!response.ok) throw new Error(`${who} answered HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ''}.`)
  try { return JSON.parse(body) } catch {
    const first = plainText(body).slice(0, 160)
    throw new Error(first ? `${who}: ${first}` : `${who} sent an unreadable answer.`)
  }
}

export const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms))
