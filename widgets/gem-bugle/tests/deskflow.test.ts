import { test } from 'node:test'
import assert from 'node:assert/strict'
import { deskBlocks, desksOn, pageName, readClippings, toggleClipping, CLIPPINGS_LIMIT } from '../deskflow.ts'
import { packFlow } from '../flow.ts'
import type { BugleItem } from '../model.ts'
import type { Story } from '../importance.ts'

const item = (id: string, sourceId = 'src'): BugleItem => ({ id, sourceId, sourceTitle: 'Source', title: `Story ${id}`, url: `https://example.org/${id}`, section: 'world', display: 'summary' } as BugleItem)
const story = (id: string): Story => ({ id, lead: item(id), items: [item(id)], outlets: ['Source'], score: 1, section: 'world' })

test('a desk: its heading, a lead, two briefs, then headlines', () => {
  const blocks = deskBlocks([{ id: 'world', label: 'World', stories: ['a', 'b', 'c', 'd', 'e'].map(story) }])
  assert.deepEqual(blocks.map(b => b.kind), ['head', 'lead', 'brief', 'brief', 'card', 'card'])
  assert.ok(blocks.every(b => b.group === 'world'))
})

test('desks run down the columns; one that runs on opens the next column with its heading; pages are named by their desks', () => {
  const blocks = deskBlocks([
    { id: 'world', label: 'World', stories: ['a', 'b', 'c', 'd'].map(story) },
    { id: 'local', label: 'Local', stories: ['e', 'f'].map(story) },
  ])
  const heights = Object.fromEntries(blocks.map(b => [b.key, b.kind === 'head' ? 20 : b.kind === 'lead' ? 120 : 40]))
  const { pages } = packFlow(blocks, heights, 230, 10)
  const named = pages.map(column => column.map(s => s.key + (s.continued ? '+' : '')))
  assert.deepEqual(named[0], ['head:world', 'world:a', 'world:b'])
  assert.equal(named[1][0], 'head:world+')
  const columns = pages.map(column => column.map(slot => ({ block: blocks.find(b => b.key === slot.key)! })))
  assert.equal(pageName(desksOn(columns.slice(1, 3)), 'Sections'), 'World & Local')
  assert.equal(pageName(['World', 'Local', 'Science'], 'x'), 'World, Local & Science')
  assert.equal(pageName([], 'Clippings'), 'Clippings')
})

test('clipping: a story kept once, newest first, let go again; at most 200; the saved list read back safely', () => {
  let clips = toggleClipping([], item('1'), 1)
  clips = toggleClipping(clips, item('2'), 2)
  assert.deepEqual(clips.map(c => c.item.id), ['2', '1'])
  clips = toggleClipping(clips, item('1'), 3)
  assert.deepEqual(clips.map(c => c.item.id), ['2'])
  let many = clips
  for (let i = 0; i < CLIPPINGS_LIMIT + 5; i++) many = toggleClipping(many, item(`m${i}`), 10 + i)
  assert.equal(many.length, CLIPPINGS_LIMIT)
  assert.deepEqual(readClippings({ version: 1, clips: [...clips, { item: { title: 3 } }, null] }).length, 1)
  assert.deepEqual(readClippings(null), [])
})
