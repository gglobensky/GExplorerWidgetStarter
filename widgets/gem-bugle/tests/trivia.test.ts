import { test } from 'node:test'
import assert from 'node:assert/strict'
import { answerTrivia, fetchTrivia, parseTrivia, TRIVIA_URL, triviaDue, triviaScore } from '../trivia.ts'

const enc = encodeURIComponent
const q = (over: Record<string, unknown> = {}) => ({
  type: 'multiple', difficulty: 'easy', category: enc('Science & Nature'),
  question: enc('What is H2O?'), correct_answer: enc('Water'), incorrect_answers: ['Salt', 'Air', 'Fire'].map(enc), ...over,
})
const respond = (body: unknown) => ({ ok: true, status: 200, statusText: '', text: async () => JSON.stringify(body) })

test('questions decoded, answers shuffled the same way all day, true-or-false in order', () => {
  const [a] = parseTrivia({ response_code: 0, results: [q()] }, '2026-12-06')
  assert.equal(a.question, 'What is H2O?')
  assert.equal(a.category, 'Science & Nature')
  assert.equal(a.answers.length, 4)
  assert.equal(a.answers[a.correct], 'Water')
  const [again] = parseTrivia({ response_code: 0, results: [q()] }, '2026-12-06')
  assert.deepEqual(again.answers, a.answers)
  const [b] = parseTrivia({ response_code: 0, results: [q({ type: 'boolean', correct_answer: 'False', incorrect_answers: ['True'] })] }, '2026-12-06')
  assert.deepEqual(b.answers, ['True', 'False'])
  assert.equal(b.correct, 1)
  assert.throws(() => parseTrivia({ response_code: 1, results: [] }, 'x'), /no questions/)
})

test('asked to wait (code 5): asked once more; the day kept after', async () => {
  const asked: string[] = []
  let first = true
  const fetchText = async (url: string) => { asked.push(url); if (first) { first = false; return respond({ response_code: 5 }) } return respond({ response_code: 0, results: [q(), q({ question: enc('Second?') })] }) }
  const waits: number[] = []
  const day = await fetchTrivia(fetchText as any, '2026-12-06', 1, undefined, async ms => { waits.push(ms) })
  assert.deepEqual(asked, [TRIVIA_URL, TRIVIA_URL])
  assert.deepEqual(waits, [6000])
  assert.equal(day.questions.length, 2)
  assert.deepEqual(day.picked, [null, null])
  assert.equal(triviaDue(day, '2026-12-06'), false)
  assert.equal(triviaDue(day, '2026-12-07'), true)
  const same = await fetchTrivia((async () => { throw new Error('not asked') }) as any, '2026-12-06', 2, day)
  assert.equal(same, day)
})

test('an answer stays once given; the score counts the right ones', () => {
  const questions = parseTrivia({ response_code: 0, results: [q(), q({ question: enc('Second?') })] }, 'd')
  let day = { version: 1 as const, date: 'd', fetchedAt: 0, questions, picked: [null, null] as Array<number | null> }
  day = answerTrivia(day, 0, questions[0].correct)
  day = answerTrivia(day, 1, (questions[1].correct + 1) % 4)
  assert.equal(answerTrivia(day, 0, 3), day)
  assert.deepEqual(triviaScore(day), { right: 1, answered: 2, total: 2 })
})

test('a failure keeps the kept questions and says why', async () => {
  const day = await fetchTrivia((async () => { throw new Error('offline') }) as any, '2026-12-07', 1, { version: 1, date: '2026-12-06', fetchedAt: 1, questions: [], picked: [] })
  assert.match(day.error ?? '', /offline/)
  assert.equal(day.date, '2026-12-06')
})
