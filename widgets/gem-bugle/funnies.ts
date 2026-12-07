// The funny pages (0.16.0, design batch B: "xkcd (JSON, CC BY-NC 2.5, credited)"). Today's strip, the newest xkcd,
// and a classic from its archive picked from the date (the same one for every reader that day). Asked once a day and
// kept (funnies-v1), so the page opens drawn; their pictures through GEM Shell's image cache like the stories'.
// xkcd's interactive strips (extra_parts: they need the site's own page) and a number that's missing (404 is a joke
// there) are passed over for the next one.
import type { NetworkTextFetch } from './feeds'
import { readJson, record } from './desks/desk.ts'
import { hashText } from './daily.ts'

export type Comic = {
  num: number
  title: string
  /** xkcd's title text (the line its site shows on hover) */
  alt: string
  img: string
  /** YYYY-MM-DD */
  date: string
  link: string
}
export type FunniesDay = { version: 1; date: string; fetchedAt: number; latest?: Comic; classic?: Comic; error?: string }

export const FUNNIES_DOCUMENT = 'funnies-v1'
const WHO = 'xkcd'
/** Tries for the day's classic (a missing number, an interactive strip) */
const CLASSIC_TRIES = 6

export const xkcdUrl = (num?: number) => num ? `https://xkcd.com/${num}/info.0.json` : 'https://xkcd.com/info.0.json'

/** One strip from xkcd's JSON, or undefined (an interactive one, or not a picture on imgs.xkcd.com). */
export function parseComic(json: unknown): Comic | undefined {
  const c = record(json)
  const num = Number(c.num)
  const img = typeof c.img === 'string' ? c.img.trim() : ''
  if (!Number.isInteger(num) || num <= 0) return undefined
  if (c.extra_parts) return undefined
  if (!/^https:\/\/imgs\.xkcd\.com\/comics\/[^?#]+\.(?:png|jpe?g|gif)$/i.test(img)) return undefined
  const title = String(c.safe_title || c.title || `xkcd ${num}`).slice(0, 200)
  const pad = (v: unknown) => String(Number(v) || 0).padStart(2, '0')
  const date = c.year ? `${Number(c.year) || 0}-${pad(c.month)}-${pad(c.day)}` : ''
  return { num, title, alt: typeof c.alt === 'string' ? c.alt.slice(0, 600) : '', img, date, link: `https://xkcd.com/${num}/` }
}

/** The day's classic: a number from the date, from the first strips to a month before the newest. */
export function classicNumber(dateKey: string, latest: number): number {
  const top = Math.max(1, latest - 12)
  return 1 + (hashText(`xkcd:${dateKey}`) % top)
}

function missing(cause: unknown): boolean {
  const status = (cause as { status?: number } | null)?.status
  return status === 404 || (cause instanceof Error && /\b404\b/.test(cause.message))
}

/**
 * Today's strip and the day's classic. A failure keeps what was kept before (and says so); a classic that can't be
 * had isn't one (the page shows today's alone).
 */
export async function fetchFunnies(fetchText: NetworkTextFetch, dateKey: string, now: number, before?: FunniesDay): Promise<FunniesDay> {
  let latest: Comic | undefined
  try {
    latest = parseComic(await readJson(fetchText, xkcdUrl(), WHO))
    if (!latest) throw new Error('xkcd’s newest strip isn’t a picture today.')
  } catch (cause) {
    const error = (cause instanceof Error ? cause.message : 'xkcd could not be read.').slice(0, 200)
    return { version: 1, date: before?.date ?? '', fetchedAt: before?.fetchedAt ?? 0, latest: before?.latest, classic: before?.classic, error }
  }
  let classic: Comic | undefined
  if (before?.date === dateKey && before.classic) classic = before.classic
  else {
    let num = classicNumber(dateKey, latest.num)
    for (let i = 0; i < CLASSIC_TRIES && !classic; i++, num = num >= latest.num - 1 ? 1 : num + 1) {
      try { classic = parseComic(await readJson(fetchText, xkcdUrl(num), WHO)) } catch (cause) {
        if (!missing(cause)) break
      }
    }
  }
  return { version: 1, date: dateKey, fetchedAt: now, latest, ...(classic ? { classic } : {}) }
}

/** Asked once a day (the Bugle waits 15 minutes before asking again after a failure). */
export function funniesDue(day: FunniesDay | undefined, dateKey: string): boolean {
  return !day || day.date !== dateKey
}

export async function loadFunnies(read?: <T = any>(name: string) => Promise<T | null>): Promise<FunniesDay | undefined> {
  try {
    const saved = await read?.<FunniesDay>(FUNNIES_DOCUMENT)
    return saved && saved.version === 1 ? saved : undefined
  } catch { return undefined }
}

export async function saveFunnies(day: FunniesDay, write?: (name: string, data: any) => Promise<void>): Promise<void> {
  await write?.(FUNNIES_DOCUMENT, day)
}
