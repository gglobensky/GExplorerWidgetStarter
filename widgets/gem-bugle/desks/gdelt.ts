import type { FeedItem } from '../model'
import { httpsUrl, list, readJson, record, text, type Desk } from './desk.ts'

// 0.5.0: GDELT's DOC 2.0 API (no key): what outlets published in the last day, in English everywhere. Titles, links,
// outlets and pictures only, never the articles. Each article counts for its own outlet, which is how the front page
// sees how widely a story is covered.
// 0.5.2: ONE request (was two, 5.5 s apart), at most every 20 minutes: GDELT answers 429 (too many requests) to more.
// The reader's country comes from each article's `sourcecountry` (its outlet's country: the Local desk). After a 429
// it waits 15 minutes; meanwhile the edition keeps GDELT's last stories.
// 0.5.4: both times are in the desk's memory (kept with the edition), so a restart or a rebuild doesn't ask again, and
// resting isn't a failure (the front page doesn't list it; Sources says why).
const ENDPOINT = 'https://api.gdeltproject.org/api/v2/doc/doc'
const QUERY = `${ENDPOINT}?query=${encodeURIComponent('sourcelang:english')}&mode=ArtList&format=json&maxrecords=250&timespan=24h&sort=HybridRel`
const COUNTRY_NAME = { US: 'United States', CA: 'Canada' } as const
const EVERY = 20 * 60_000
const AFTER_REFUSAL = 15 * 60_000

/** GDELT's dates: 20261205T231500Z. */
export function gdeltDate(value: unknown): number | undefined {
  if (typeof value !== 'string') return undefined
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(value)
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : undefined
}

/** `home`: the reader's country as GDELT names it; its outlets' stories go to the Local desk, the others to World. */
export function parseGdelt(value: unknown, home: string): FeedItem[] {
  const seen = new Set<string>()
  return list(record(value).articles).flatMap(entry => {
    const a = record(entry)
    const url = httpsUrl(a.url)
    const title = text(a.title, 300)
    const outlet = text(a.domain, 120)?.replace(/^www\./, '')
    if (!url || !title || !outlet || seen.has(url)) return []
    seen.add(url)
    const local = text(a.sourcecountry, 80) === home
    return [{
      id: `gdelt:${url}`,
      title,
      url,
      ...(gdeltDate(a.seendate) ? { publishedAt: gdeltDate(a.seendate) } : {}),
      categories: [local ? 'local' : 'world'],
      ...(httpsUrl(a.socialimage) ? { imageUrl: httpsUrl(a.socialimage) } : {}),
      outlet,
    }]
  })
}


export const GDELT_DESK: Desk = {
  id: 'gdelt',
  title: 'The world’s press (GDELT)',
  publisher: 'The GDELT Project',
  description: 'What outlets around the world published in the last day, to see which stories matter most.',
  siteUrl: 'https://www.gdeltproject.org/',
  endpoint: ENDPOINT,
  section: 'auto',
  display: 'headlines',
  async load(fetchText, ctx) {
    const home = COUNTRY_NAME[ctx.region.country]
    const memory = ctx.memory
    const lastAt = typeof memory.lastAt === 'number' ? memory.lastAt : 0
    const waitUntil = typeof memory.waitUntil === 'number' ? memory.waitUntil : 0
    const at = (t: number) => new Date(t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
    if (ctx.now < waitUntil) return { items: [], kept: true, note: `GDELT asked to wait; next try after ${at(waitUntil)}.` }
    if (memory.country === home && ctx.now - lastAt < EVERY) return { items: [], kept: true, note: `Asked at ${at(lastAt)}; next after ${at(lastAt + EVERY)}.` }
    memory.lastAt = ctx.now
    memory.country = home
    try {
      return { items: parseGdelt(await readJson(fetchText, QUERY, 'GDELT'), home) }
    } catch (cause) {
      const status = (cause as { status?: unknown }).status
      if (status === 429 || /\b429\b/.test(String((cause as Error)?.message))) {
        memory.waitUntil = ctx.now + AFTER_REFUSAL
        return { items: [], kept: true, note: `GDELT asked to wait (too many requests); next try after ${at(ctx.now + AFTER_REFUSAL)}.` }
      }
      throw cause
    }
  },
}
