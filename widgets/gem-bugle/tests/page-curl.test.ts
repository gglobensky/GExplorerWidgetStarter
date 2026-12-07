import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cornerAt, curl, type Point } from '../page-curl.ts'

const area = (p: Point[]) => Math.abs(p.reduce((a, q, i) => { const r = p[(i + 1) % p.length]; return a + q.x * r.y - r.x * q.y }, 0)) / 2

test('a page turned forward peels from its lower right corner and lands as the page on its left', () => {
  const w = 100, h = 140
  const start = curl(w, h, ...Object.values(cornerAt(w, h, true, 0)) as [Point, Point])
  assert.equal(area(start.front), w * h)
  assert.equal(start.flap.length, 0)
  for (const t of [0.2, 0.5, 0.8]) {
    const { corner, to } = cornerAt(w, h, true, t)
    const c = curl(w, h, corner, to)
    // what lifts is what folds over: the page is never torn nor grows
    assert.ok(Math.abs(area(c.front) + area(c.flap) - w * h) < 0.5)
    assert.ok(c.fold)
  }
  const end = curl(w, h, ...Object.values(cornerAt(w, h, true, 1)) as [Point, Point])
  assert.ok(area(end.front) < 0.5)
  // landed exactly on the left page (x -100 to 0)
  assert.deepEqual([Math.min(...end.flap.map(p => p.x)), Math.max(...end.flap.map(p => p.x))].map(Math.round), [-100, 0])
})

test('backward: from the lower left corner, landing on the right', () => {
  const end = curl(100, 140, ...Object.values(cornerAt(100, 140, false, 1)) as [Point, Point])
  assert.deepEqual([Math.min(...end.flap.map(p => p.x)), Math.max(...end.flap.map(p => p.x))].map(Math.round), [100, 200])
})
