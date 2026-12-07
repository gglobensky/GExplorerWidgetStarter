// Trivia (0.17.0, design batch B: "Open Trivia DB (no key)"). Ten questions a day from the Open Trivia Database,
// asked once a day and kept with the reader's answers (trivia-v1). Its data is under CC BY-SA 4.0: shown as it comes
// (only its URL encoding undone), credited on the page and in the colophon with the licence linked. The API answers
// one request per address every 5 seconds (response_code 5): asked again once after 6 s.
import type { NetworkTextFetch } from './feeds'
import { list, readJson, record } from './desks/desk.ts'
import { hashText } from './daily.ts'

export type TriviaQuestion = {
  category: string
  difficulty: 'easy' | 'medium' | 'hard'
  kind: 'multiple' | 'boolean'
  question: string
  /** In the order shown (True, False for a true-or-false one; shuffled from the date otherwise) */
  answers: string[]
  correct: number
}
export type TriviaDay = {
  version: 1
  date: string
  fetchedAt: number
  questions: TriviaQuestion[]
  /** The reader's answer to each question (an index in its answers), null while unanswered */
  picked: Array<number | null>
  error?: string
}

export const TRIVIA_DOCUMENT = 'trivia-v1'
export const TRIVIA_URL = 'https://opentdb.com/api.php?amount=10&encode=url3986'
const WHO = 'The Open Trivia Database'
const RATE_WAIT_MS = 6000

function decode(value: unknown): string {
  if (typeof value !== 'string') return ''
  try { return decodeURIComponent(value).trim().slice(0, 400) } catch { return '' }
}

/** The answers in the order shown: True, False for a true-or-false; otherwise shuffled, the same way all day. */
function arrange(kind: TriviaQuestion['kind'], right: string, wrong: string[], seed: string): { answers: string[]; correct: number } {
  if (kind === 'boolean') {
    const answers = ['True', 'False']
    return { answers, correct: right.toLowerCase() === 'true' ? 0 : 1 }
  }
  const all = [right, ...wrong]
  let h = hashText(seed)
  for (let i = all.length - 1; i > 0; i--) {
    h = (Math.imul(h, 1103515245) + 12345) >>> 0
    const j = h % (i + 1)
    ;[all[i], all[j]] = [all[j], all[i]]
  }
  return { answers: all, correct: all.indexOf(right) }
}

/** The day's questions from the API's answer (url3986 encoding), or an Error saying why there are none. */
export function parseTrivia(json: unknown, dateKey: string): TriviaQuestion[] {
  const body = record(json)
  const code = Number(body.response_code)
  if (code === 5) throw Object.assign(new Error('The Open Trivia Database asked to wait a few seconds.'), { rate: true })
  if (code !== 0) throw new Error(`The Open Trivia Database had no questions (code ${Number.isFinite(code) ? code : '?'}).`)
  const out: TriviaQuestion[] = []
  for (const raw of list(body.results)) {
    const q = record(raw)
    const kind = decode(q.type) === 'boolean' ? 'boolean' : 'multiple'
    const difficulty = (['easy', 'medium', 'hard'] as const).find(d => d === decode(q.difficulty)) ?? 'medium'
    const question = decode(q.question)
    const right = decode(q.correct_answer)
    const wrong = list(q.incorrect_answers).map(decode).filter(Boolean)
    if (!question || !right || (kind === 'multiple' && wrong.length < 1)) continue
    out.push({ category: decode(q.category) || 'General', difficulty, kind, question, ...arrange(kind, right, wrong, `${dateKey}:${question}`) })
  }
  if (!out.length) throw new Error('The Open Trivia Database sent no questions.')
  return out
}

/**
 * The day's questions: the ones kept when they're the day's, else ten new ones. A failure keeps what was kept (and says
 * why); asked to wait (code 5), it asks once more after 6 s.
 */
export async function fetchTrivia(fetchText: NetworkTextFetch, dateKey: string, now: number, before?: TriviaDay, wait: (ms: number) => Promise<void> = ms => new Promise(r => setTimeout(r, ms))): Promise<TriviaDay> {
  if (before?.date === dateKey && before.questions.length) return before
  let questions: TriviaQuestion[] | undefined
  let error: string | undefined
  for (let attempt = 0; attempt < 2 && !questions; attempt++) {
    try { questions = parseTrivia(await readJson(fetchText, TRIVIA_URL, WHO), dateKey) } catch (cause) {
      error = (cause instanceof Error ? cause.message : 'The questions could not be read.').slice(0, 200)
      if (!(cause as { rate?: boolean } | null)?.rate) break
      if (attempt === 0) await wait(RATE_WAIT_MS)
    }
  }
  if (!questions) return { version: 1, date: before?.date ?? '', fetchedAt: before?.fetchedAt ?? 0, questions: before?.questions ?? [], picked: before?.picked ?? [], error }
  return { version: 1, date: dateKey, fetchedAt: now, questions, picked: questions.map(() => null) }
}

export function triviaDue(day: TriviaDay | undefined, dateKey: string): boolean {
  return !day || day.date !== dateKey || !day.questions.length
}

/** The day with the reader's answer to question <index> (once answered, it stays). */
export function answerTrivia(day: TriviaDay, index: number, choice: number): TriviaDay {
  if (index < 0 || index >= day.questions.length || day.picked[index] != null) return day
  if (choice < 0 || choice >= day.questions[index].answers.length) return day
  const picked = day.questions.map((_, i) => i === index ? choice : day.picked[i] ?? null)
  return { ...day, picked }
}

export function triviaScore(day: TriviaDay | undefined): { right: number; answered: number; total: number } {
  const total = day?.questions.length ?? 0
  let right = 0, answered = 0
  day?.questions.forEach((q, i) => {
    const p = day.picked[i]
    if (p == null) return
    answered++
    if (p === q.correct) right++
  })
  return { right, answered, total }
}

export async function loadTrivia(read?: <T = any>(name: string) => Promise<T | null>): Promise<TriviaDay | undefined> {
  try {
    const saved = await read?.<TriviaDay>(TRIVIA_DOCUMENT)
    return saved && saved.version === 1 && Array.isArray(saved.questions) ? saved : undefined
  } catch { return undefined }
}

export async function saveTrivia(day: TriviaDay, write?: (name: string, data: any) => Promise<void>): Promise<void> {
  await write?.(TRIVIA_DOCUMENT, day)
}
