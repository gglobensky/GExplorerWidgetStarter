import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dailyWord, isWord, letterMarks, puzzleNumber, score } from '../typeset.ts'
import { ANSWERS, GUESSES } from '../words5.ts'

test('the lists', () => {
  assert.ok(ANSWERS.length > 2000)
  assert.ok(GUESSES.length > 6000)
  assert.equal(new Set(ANSWERS).size, ANSWERS.length)
  for (const w of ANSWERS) assert.match(w, /^[a-z]{5}$/)
  assert.ok(isWord('crane') && isWord('CRANE'))
  assert.ok(!isWord('xqzvw'))
})

test('one word a day, the same for everyone, none twice in a row', () => {
  assert.equal(dailyWord('2026-12-06'), dailyWord('2026-12-06'))
  assert.notEqual(dailyWord('2026-12-06'), dailyWord('2026-12-07'))
  assert.equal(puzzleNumber('2026-12-07'), 1)
  assert.ok(isWord(dailyWord('2027-03-01')))
})

test('marks, with repeated letters counted right', () => {
  assert.deepEqual(score('crane', 'crane'), ['correct', 'correct', 'correct', 'correct', 'correct'])
  assert.deepEqual(score('eerie', 'there'), ['present', 'absent', 'present', 'absent', 'correct'])
  assert.deepEqual(score('llama', 'hello'), ['present', 'present', 'absent', 'absent', 'absent'])
  assert.deepEqual(letterMarks(['eerie'], 'there'), { e: 'correct', r: 'present', i: 'absent' })
})
