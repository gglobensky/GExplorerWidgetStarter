import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dailyLadder, isLadderWord, oneApart, shortestWay } from '../ladder.ts'

test('one letter apart; words', () => {
  assert.ok(oneApart('cold', 'cord'))
  assert.ok(!oneApart('cold', 'cold'))
  assert.ok(!oneApart('cold', 'card'))
  assert.ok(isLadderWord('word') && !isLadderWord('qxzv'))
})

test('the day’s ladder: the same for everyone, its par its shortest way, through words', () => {
  for (const day of ['2026-12-06', '2026-12-07', '2027-01-15', '2027-06-30']) {
    const l = dailyLadder(day)
    assert.deepEqual(l, dailyLadder(day))
    assert.ok(l.par === 4 || l.par === 5, `${day}: par ${l.par}`)
    assert.equal(l.way.length - 1, l.par)
    assert.equal(shortestWay(l.start, l.end)!.length - 1, l.par)
    for (let i = 1; i < l.way.length; i++) assert.ok(oneApart(l.way[i - 1], l.way[i]))
  }
  assert.notDeepEqual(dailyLadder('2026-12-06'), dailyLadder('2026-12-07'))
})
