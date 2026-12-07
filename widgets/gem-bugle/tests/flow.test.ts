import { test } from 'node:test'
import assert from 'node:assert/strict'
import { packFlow, type FlowBlock } from '../flow.ts'
import { autoDay, chosenDay, gamesPerRow, scoreBlocks } from '../scoreboard.ts'
import type { Game, ScoresDay } from '../sports.ts'

const keys = (pages: Array<Array<{ key: string; continued?: boolean }>>) => pages.map(p => p.map(s => s.key + (s.continued ? '+' : '')))

test('blocks fill a page in order, then the next one', () => {
  const blocks: FlowBlock[] = ['a', 'b', 'c', 'd'].map(key => ({ key }))
  const { pages, dropped } = packFlow(blocks, { a: 40, b: 40, c: 40, d: 40 }, 100, 10)
  assert.deepEqual(keys(pages), [['a', 'b'], ['c', 'd']])
  assert.equal(dropped, 0)
})

test('a heading never ends a page, and a carried-on run opens with it again', () => {
  const blocks: FlowBlock[] = [
    { key: 'nhl', group: 'nhl', header: true }, { key: 'n1', group: 'nhl' }, { key: 'n2', group: 'nhl' },
    { key: 'nfl', group: 'nfl', header: true }, { key: 'f1', group: 'nfl' }, { key: 'f2', group: 'nfl' }, { key: 'f3', group: 'nfl' },
  ]
  const h = { nhl: 20, n1: 40, n2: 40, nfl: 20, f1: 40, f2: 40, f3: 40 }
  const { pages } = packFlow(blocks, h, 125)
  // nfl (20) would fit after n2 (100 + 20) but not with f1: it moves to the next page with it
  assert.deepEqual(keys(pages), [['nhl', 'n1', 'n2'], ['nfl', 'f1', 'f2'], ['nfl+', 'f3']])
})

test('a block taller than a page gets one of its own; nothing loops or is lost', () => {
  const blocks: FlowBlock[] = [{ key: 'h', group: 'g', header: true }, { key: 'big', group: 'g' }, { key: 'small', group: 'g' }]
  const { pages, dropped } = packFlow(blocks, { h: 20, big: 500, small: 10 }, 100)
  assert.deepEqual(keys(pages), [['h', 'big'], ['h+', 'small']])
  assert.equal(dropped, 0)
})

test('past the most pages, the rest is counted as left out', () => {
  const blocks: FlowBlock[] = ['a', 'b', 'c', 'd', 'e'].map(key => ({ key }))
  const { pages, dropped } = packFlow(blocks, { a: 60, b: 60, c: 60, d: 60, e: 60 }, 100, 0, 2)
  assert.equal(pages.length, 2)
  assert.equal(dropped, 3)
})

test('nothing to lay out still gives one (empty) page', () => {
  assert.deepEqual(packFlow([], {}, 100).pages, [[]])
})

const game = (id: string, dateKey: string, state: Game['state'] = 'final'): Game => ({ id, league: 'nhl', dateKey, state, detail: '', away: { name: 'A', short: 'A', full: 'A' }, home: { name: 'B', short: 'B', full: 'B' } })
const day = (boards: ScoresDay['boards']): ScoresDay => ({ version: 1, fetchedAt: 0, today: '2026-12-06', yesterday: '2026-12-05', boards })
const at = (hour: number) => new Date(2026, 11, 6, hour).getTime()

test('the scores as blocks: a heading, rows of games, then the notes', () => {
  const sheet = day([
    { league: 'nhl', games: [game('1', '2026-12-06'), game('2', '2026-12-06'), game('3', '2026-12-06'), game('y', '2026-12-05')] },
    { league: 'mlb', games: [] },
    { league: 'nba', games: [], error: 'ESPN (NBA) answered HTTP 403.' },
  ])
  const blocks = scoreBlocks(sheet, ['nhl', 'mlb', 'nba'], 'today', 2)
  assert.deepEqual(blocks.map(b => b.key), ['league:nhl', 'row:nhl:0', 'row:nhl:1', 'note:nba', 'note:quiet'])
  const quiet = blocks.at(-1)!
  assert.equal(quiet.kind === 'note' && quiet.text, 'No games today: MLB.')
  assert.equal(gamesPerRow(320), 2)
  assert.equal(gamesPerRow(100), 1)
})

test('the day the scores open on: yesterday in the morning, today once games start or from noon', () => {
  const scheduled = day([{ league: 'nhl', games: [game('t', '2026-12-06', 'scheduled'), game('y', '2026-12-05')] }])
  assert.equal(autoDay(scheduled, ['nhl'], at(9)), 'yesterday')
  assert.equal(autoDay(scheduled, ['nhl'], at(13)), 'today')
  const started = day([{ league: 'nhl', games: [game('t', '2026-12-06', 'live'), game('y', '2026-12-05')] }])
  assert.equal(autoDay(started, ['nhl'], at(9)), 'today')
  const noneToday = day([{ league: 'nhl', games: [game('y', '2026-12-05')] }])
  assert.equal(autoDay(noneToday, ['nhl'], at(20)), 'yesterday')
  // The reader's choice holds for its day only
  assert.equal(chosenDay({ date: '2026-12-06', day: 'yesterday' }, started, ['nhl'], at(20)), 'yesterday')
  assert.equal(chosenDay({ date: '2026-12-05', day: 'yesterday' }, started, ['nhl'], at(20)), 'today')
})
