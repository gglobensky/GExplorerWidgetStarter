import { test } from 'node:test'
import assert from 'node:assert/strict'
import { rankStories, sameStory, tokens } from '../importance.ts'
import { pickBrightSide } from '../brightside.ts'
import type { BugleItem } from '../model.ts'

const now = Date.UTC(2026, 11, 6, 12)
let n = 0
function item(title: string, extra: Partial<BugleItem> = {}): BugleItem {
  n++
  return { id: `i${n}`, title, url: `https://example.com/${n}`, publishedAt: now - 3_600_000, categories: [], sourceId: extra.sourceId ?? `s${n}`, sourceTitle: extra.sourceTitle ?? `Outlet ${n}`, section: 'latest', display: 'summary', ...extra }
}

test('headlines naming the same things are one story', () => {
  assert.ok(sameStory(tokens('Senate passes Ukraine aid package after long debate'), tokens('Ukraine aid package clears the Senate')))
  assert.ok(!sameStory(tokens('Senate passes Ukraine aid package'), tokens('Apple unveils a new iPhone in California')))
  assert.ok(!sameStory(tokens('Trump says tariffs will rise'), tokens('Trump visits Ohio factory')))
})

test('a story many outlets cover outranks a lone one, and its lead is an outlet’s story with an excerpt', () => {
  const items = [
    item('Lone local bake sale raises funds', { summary: 'x' }),
    item('Senate passes Ukraine aid package', { outlet: 'apnews.com' }),
    item('Ukraine aid package clears Senate in late vote', { outlet: 'reuters.com' }),
    item('Senate approves Ukraine aid package', { summary: 'The Senate…', sourceTitle: 'NPR News' }),
    item('Senate Ukraine aid package passes', { aggregator: true, weight: 3, outlet: 'Wikipedia' }),
  ]
  const [top, second] = rankStories(items, now)
  assert.equal(top.items.length, 4)
  assert.equal(top.lead.sourceTitle, 'NPR News')
  assert.equal(top.outlets.length, 4)
  assert.ok(top.score > second.score)
})

test('Wikipedia’s most read lifts the story it names', () => {
  const a = item('Eruption at Mount Etna forces evacuations')
  const b = item('Central bank holds rates steady')
  const ranked = rankStories([a, b], now, [{ title: 'Mount Etna', url: 'https://en.wikipedia.org/wiki/Mount_Etna', views: 900_000 }])
  assert.equal(ranked[0].lead.title, a.title)
})

test('the good-news desks are not on the front, and an old story fades', () => {
  const ranked = rankStories([
    item('Puppy rescued from well', { section: 'brightside' }),
    item('Old news about bridges', { publishedAt: now - 100 * 3_600_000 }),
  ], now)
  assert.equal(ranked.length, 0)
})

test('the Bright Side keeps its pick for the day and prefers the good-news desks', () => {
  const good = item('Volunteers restore a coral reef', { section: 'brightside', imageUrl: 'https://example.com/r.jpg' })
  const grim = item('Rescue after deadly crash', { section: 'brightside' })
  const first = pickBrightSide([grim, good], [], '2026-12-06', now)
  assert.equal(first?.item.title, good.title)
  assert.equal(first?.from, 'desk')
  const again = pickBrightSide([item('Another kind story', { section: 'brightside' })], [], '2026-12-06', now, first)
  assert.equal(again, first)
  const next = pickBrightSide([good], [], '2026-12-07', now, first)
  assert.equal(next, undefined) // shown yesterday, nothing else warm
})
