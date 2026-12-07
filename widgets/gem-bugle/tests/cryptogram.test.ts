import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dailyCryptogram, solved } from '../cryptogram.ts'
import { PROVERBS } from '../proverbs.ts'

test('the day’s cryptogram: the same for everyone, no letter for itself, decodes back', () => {
  for (const day of ['2026-12-06', '2026-12-07', '2027-02-01']) {
    const c = dailyCryptogram(day)
    assert.deepEqual(c, dailyCryptogram(day))
    for (const [x, p] of Object.entries(c.key)) assert.notEqual(x, p)
    assert.equal(c.cipher.replace(/[A-Z]/g, x => c.key[x]), c.plain)
    assert.ok(PROVERBS.map(p => p.toUpperCase()).includes(c.plain))
    assert.ok(solved(c, c.key))
    assert.ok(!solved(c, {}))
  }
  assert.notEqual(dailyCryptogram('2026-12-06').plain, dailyCryptogram('2026-12-07').plain)
  assert.equal(new Set(PROVERBS).size, PROVERBS.length)
})
