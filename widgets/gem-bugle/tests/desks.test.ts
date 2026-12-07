import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseWikipediaDay } from '../desks/wikipedia.ts'
import { parseHackerNews } from '../desks/hackernews.ts'
import { gdeltDate, parseGdelt } from '../desks/gdelt.ts'
import { plainText } from '../desks/desk.ts'
import { withDefaults, defaultIds, migrateDefaults } from '../defaults.ts'

const page = (t: string, extra: Record<string, unknown> = {}) => ({ titles: { canonical: t.replace(/ /g, '_'), normalized: t }, content_urls: { desktop: { page: `https://en.wikipedia.org/wiki/${t.replace(/ /g, '_')}` } }, ...extra })

test('Wikipedia’s day: In the news by its bold link, featured, picture, most read, on this day', () => {
  const day = parseWikipediaDay({
    tfa: page('Ada Lovelace', { extract: 'A mathematician.', thumbnail: { source: 'https://upload.wikimedia.org/a.jpg' } }),
    image: { title: 'File:Aurora_over_lake.jpg', thumbnail: { source: 'https://upload.wikimedia.org/b.jpg' }, file_page: 'https://commons.wikimedia.org/wiki/File:Aurora.jpg', artist: { text: 'Jane Doe' }, license: { type: 'CC BY-SA 4.0' } },
    mostread: { articles: [page('Main Page', { views: 9e6 }), page('Mount Etna', { views: 500000 })] },
    news: [{ story: '<!--Dec 5--> In <a href="./Italy">Italy</a>, <b><a href="./Mount_Etna" title="Mount Etna">Mount Etna</a></b> erupts &amp; forces evacuations.', links: [page('Italy'), page('Mount Etna', { extract: 'A volcano.' })] }],
    onthisday: [{ text: 'An old event.', year: 1900, pages: [page('Old')] }, { text: 'A newer event.', year: 1990, pages: [] }],
  }, '2026-12-06', 1000)
  assert.equal(day.items.length, 1)
  assert.equal(day.items[0].title, 'In Italy, Mount Etna erupts & forces evacuations.')
  assert.equal(day.items[0].url, 'https://en.wikipedia.org/wiki/Mount_Etna')
  assert.equal(day.items[0].summary, 'A volcano.')
  assert.equal(day.wiki.featured?.title, 'Ada Lovelace')
  assert.equal(day.wiki.picture?.title, 'Aurora_over_lake')
  assert.equal(day.wiki.mostRead.map(a => a.title).join(), 'Mount Etna')
  assert.deepEqual(day.wiki.onThisDay.map(e => e.year), [1990, 1900])
})

test('Hacker News: points become a weight, a text post links to its discussion', () => {
  const items = parseHackerNews({ hits: [{ objectID: '1', title: 'Show HN: a thing', points: 999, created_at_i: 10 }, { objectID: '2', title: 'A link', url: 'https://example.com/x', points: 9 }] })
  assert.equal(items[0].url, 'https://news.ycombinator.com/item?id=1')
  assert.ok(items[0].weight! > 2.9 && items[0].weight! <= 3)
  assert.equal(items[1].url, 'https://example.com/x')
  assert.equal(items[0].publishedAt, 10_000)
})

test('GDELT: each article is its outlet’s, dates read', () => {
  assert.equal(gdeltDate('20261205T231500Z'), Date.UTC(2026, 11, 5, 23, 15))
  const items = parseGdelt({ articles: [
    { url: 'https://www.x.com/a', title: 'A', domain: 'www.x.com', seendate: '20261205T231500Z', socialimage: 'https://x.com/a.jpg', sourcecountry: 'Canada' },
    { url: 'https://www.x.com/a', title: 'A again', domain: 'x.com' },
    { url: 'https://y.co.uk/b', title: 'B', domain: 'y.co.uk', sourcecountry: 'United Kingdom' },
  ] }, 'Canada')
  assert.equal(items.length, 2)
  assert.equal(items[0].outlet, 'x.com')
  assert.deepEqual(items.map(i => i.categories[0]), ['local', 'world'])
})

test('plain text from short HTML', () => {
  assert.equal(plainText('<b>A</b> &#8220;quote&#8221; &nbsp; <!-- c -->end'), 'A “quote” end')
})

test('defaults are offered once: a removed one never comes back, an existing feed is not doubled', () => {
  const first = withDefaults([], [], 1)
  assert.equal(first.added, defaultIds().length)
  assert.ok(first.sources.some(s => s.desk === 'wikipedia'))
  const removed = first.sources.filter(s => s.defaultId !== 'npr-news')
  const again = withDefaults(removed, first.offered, 2)
  assert.equal(again.added, 0)
  assert.equal(again.sources.length, removed.length)
  const mine = [{ id: 'mine', feedUrl: 'https://feeds.npr.org/1001/rss.xml', title: 'NPR', section: 'auto' as const, display: 'summary' as const, enabled: true, addedAt: 1 }]
  const old = withDefaults(mine, [], 3)
  assert.equal(old.sources.filter(s => s.feedUrl === mine[0].feedUrl).length, 1)
})

import { passing } from '../edition.ts'
test('only passing failures are tried again', () => {
  assert.ok(passing('NPR News took too long to answer.'))
  assert.ok(passing('Network error: No such host is known.'))
  assert.ok(passing('IPC timeout for network:fetch'))
  assert.ok(passing('HTTP 503: Service Unavailable'))
  assert.ok(!passing('HTTP 404: Not Found'))
  assert.ok(!passing('GDELT asked the Bugle to wait (too many requests); its last stories are kept.'))
  assert.ok(!passing('The address did not return a readable RSS or Atom feed.'))
})

test('moved defaults get their new address, retired ones leave, the reader’s own stay', () => {
  const base = { section: 'auto' as const, display: 'summary' as const, enabled: true, addedAt: 1, title: 'x' }
  const { sources, changed } = migrateDefaults([
    { ...base, id: 'a', feedUrl: 'https://www.cbc.ca/webfeed/rss/rss-topstories', defaultId: 'cbc-top' },
    { ...base, id: 'b', feedUrl: 'https://www.positive.news/feed/', defaultId: 'positive-news' },
    { ...base, id: 'c', feedUrl: 'https://www.positive.news/feed/' },
  ])
  assert.ok(changed)
  assert.deepEqual(sources.map(s => s.id), ['a', 'c'])
  assert.equal(sources[0].feedUrl, 'https://rss.cbc.ca/lineup/topstories.xml')
})

import { GDELT_DESK } from '../desks/gdelt.ts'
test('GDELT rests between requests and after a 429, from its memory', async () => {
  let calls = 0
  const ok = async () => { calls++; return { ok: true, status: 200, text: async () => '{"articles":[]}' } }
  const memory: Record<string, unknown> = {}
  const ctx = { dateKey: '2026-12-06', region: { country: 'US' as const, locale: 'en-US' }, now: 1_000_000, memory }
  await GDELT_DESK.load(ok, ctx)
  const again = await GDELT_DESK.load(ok, { ...ctx, now: ctx.now + 60_000 })
  assert.equal(calls, 1)
  assert.ok(again.kept)
  const refused = async () => { calls++; throw Object.assign(new Error('HTTP 429: Too Many Requests'), { status: 429 }) }
  const r = await GDELT_DESK.load(refused, { ...ctx, now: ctx.now + 30 * 60_000 })
  assert.ok(r.kept)
  await GDELT_DESK.load(ok, { ...ctx, now: ctx.now + 31 * 60_000 })
  assert.equal(calls, 2)
})
