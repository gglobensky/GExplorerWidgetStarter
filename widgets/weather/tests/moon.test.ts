import { test } from 'node:test'
import assert from 'node:assert/strict'
import { moonPhase, moonLitPath, SYNODIC_DAYS } from '../moon.ts'

// Days between the computed phase and the expected one, around the month (the mean moon is within ~14 hours)
const daysOff = (time: number, expected: number) => {
  const d = Math.abs(moonPhase(time).phase - expected)
  return Math.min(d, 1 - d) * SYNODIC_DAYS
}

test('known new moons', () => {
  assert.ok(daysOff(Date.UTC(2024, 3, 8, 18, 21), 0) < 0.75)    // the April 2024 solar eclipse
  assert.ok(daysOff(Date.UTC(2026, 1, 17, 12, 1), 0) < 0.75)    // the February 2026 annular eclipse
  assert.equal(moonPhase(Date.UTC(2024, 3, 8, 18, 21)).name, 'new')
})

test('known full moons', () => {
  assert.ok(daysOff(Date.UTC(2024, 0, 25, 17, 54), 0.5) < 0.75)
  assert.ok(daysOff(Date.UTC(2025, 2, 14, 6, 55), 0.5) < 0.75)  // the March 2025 lunar eclipse
  const full = moonPhase(Date.UTC(2025, 2, 14, 6, 55))
  assert.equal(full.name, 'full')
  assert.ok(full.illumination > 0.99)
})

test('names, waxing and illumination through a month', () => {
  const start = Date.UTC(2024, 3, 8, 18, 21)
  const at = (days: number) => moonPhase(start + days * 86_400_000)
  assert.equal(at(3.7).name, 'waxing-crescent')
  assert.equal(at(7.4).name, 'first-quarter')
  assert.ok(Math.abs(at(7.4).illumination - 0.5) < 0.1)
  assert.equal(at(11).name, 'waxing-gibbous')
  assert.equal(at(18.5).name, 'waning-gibbous')
  assert.equal(at(22.1).name, 'last-quarter')
  assert.equal(at(26).name, 'waning-crescent')
  assert.equal(at(3).waxing, true)
  assert.equal(at(20).waxing, false)
  assert.equal(at(3).label, 'Waxing crescent')
})

test('before the reference new moon and far after it', () => {
  const apollo = moonPhase(Date.UTC(1969, 6, 20, 20, 17))   // Apollo 11's landing: the moon ~6.5 days old, waxing
  assert.ok(apollo.phase >= 0 && apollo.phase < 1)
  assert.ok(apollo.waxing && apollo.age > 5.5 && apollo.age < 7.5)
  const q = moonPhase(Date.UTC(2100, 0, 1)).phase
  assert.ok(q >= 0 && q < 1)
})

test('the lit path: limb on the lit side, terminator bulging the right way', () => {
  // waxing crescent: limb clockwise through the right (sweep 1), terminator back through the right too (sweep 0)
  assert.match(moonLitPath(0.1), /^M 50 4 A 46 46 0 0 1 50 96 A [\d.]+ 46 0 0 0 50 4 Z$/)
  // waxing gibbous: terminator through the left (sweep 1)
  assert.match(moonLitPath(0.4), /A 46 46 0 0 1 50 96 A [\d.]+ 46 0 0 1 50 4 Z$/)
  // waning gibbous: limb through the left (sweep 0), terminator through the right (sweep 0)
  assert.match(moonLitPath(0.6), /A 46 46 0 0 0 50 96 A [\d.]+ 46 0 0 0 50 4 Z$/)
  // waning crescent: terminator through the left (sweep 1)
  assert.match(moonLitPath(0.9), /A 46 46 0 0 0 50 96 A [\d.]+ 46 0 0 1 50 4 Z$/)
  // full: the terminator is the other limb (rx = r)
  assert.match(moonLitPath(0.5), /^M 50 4 A 46 46 0 0 0 50 96 A 46 46 0 0 0 50 4 Z$/)
})
