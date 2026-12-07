import type { BugleSource } from './model'
import { STARTER_SOURCES } from './starter-catalog.ts'
import { DESKS } from './desks/index.ts'

// 0.5.0 (Guillaume, 2026-12-06): plug and play. A new Bugle prints an edition on its first open: the built-in desks
// and the shelf's default feeds are on. Each default is offered ONCE (the ids go in sources-v1's `defaults`): a feed
// the reader removes never comes back, and a Bugle that already had sources gets the new defaults once, beside its
// own. Desks can't be removed, only paused.

/**
 * 0.5.4: defaults that changed. `moved`: a new address (a Bugle that still has the old one gets the new); `retired`: a
 * default that no longer works (refused GEM Shell, HTTP 403), removed from Bugles that still have it as we added it.
 */
const MOVED: Record<string, { from: string; to: string }> = {
  'cbc-top': { from: 'https://www.cbc.ca/webfeed/rss/rss-topstories', to: 'https://rss.cbc.ca/lineup/topstories.xml' },
}
const RETIRED: Record<string, string> = {
  'positive-news': 'https://www.positive.news/feed/',
}

/** The sources with the moved defaults' new addresses and the retired defaults left out. */
export function migrateDefaults(sources: BugleSource[]): { sources: BugleSource[]; changed: boolean } {
  let changed = false
  const next = sources.flatMap(source => {
    const id = source.defaultId
    if (!id) return [source]
    if (RETIRED[id] === source.feedUrl) { changed = true; return [] }
    const moved = MOVED[id]
    if (moved && moved.from === source.feedUrl) { changed = true; return [{ ...source, feedUrl: moved.to, lastError: undefined }] }
    return [source]
  })
  return { sources: next, changed }
}

export function deskSourceId(id: string): string {
  return `desk-${id}`
}

export function defaultIds(): string[] {
  return [
    ...DESKS.map(desk => deskSourceId(desk.id)),
    ...STARTER_SOURCES.filter(s => s.default).map(s => s.id),
  ]
}

/** The sources with the defaults not offered yet added (at the end), and the new list of defaults offered. */
export function withDefaults(sources: BugleSource[], offered: readonly string[], now = Date.now()): { sources: BugleSource[]; offered: string[]; added: number } {
  const done = new Set(offered)
  const feeds = new Set(sources.map(s => s.feedUrl))
  const ids = new Set(sources.map(s => s.id))
  const next = [...sources]
  let added = 0
  for (const desk of DESKS) {
    const id = deskSourceId(desk.id)
    if (done.has(id)) continue
    done.add(id)
    if (ids.has(id)) continue
    next.push({
      id, feedUrl: desk.endpoint, siteUrl: desk.siteUrl, title: desk.title, description: desk.description,
      section: desk.section, display: desk.display, enabled: true, addedAt: now, desk: desk.id, defaultId: id,
    })
    ids.add(id)
    added++
  }
  for (const starter of STARTER_SOURCES) {
    if (!starter.default || done.has(starter.id)) continue
    done.add(starter.id)
    if (feeds.has(starter.feedUrl)) continue
    let id = `starter-${starter.id}`
    for (let n = 2; ids.has(id); n++) id = `starter-${starter.id}-${n}`
    next.push({
      id, feedUrl: starter.feedUrl, siteUrl: starter.siteUrl, title: starter.title, description: starter.description,
      section: starter.section, display: starter.display, enabled: true, addedAt: now, defaultId: starter.id,
    })
    ids.add(id)
    feeds.add(starter.feedUrl)
    added++
  }
  return { sources: next, offered: [...done], added }
}
