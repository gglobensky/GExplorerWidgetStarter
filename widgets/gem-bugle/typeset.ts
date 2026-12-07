import { ANSWERS, GUESSES } from './words5.ts'

// 0.8.0 (design batch B): Typeset, the Bugle's daily word: five letters, six tries, the same word for everyone on a
// given day, made offline from the date (like the sudoku). Our own name and look; the words from SCOWL (words5.ts).

export const LENGTH = 5
export const TRIES = 6
export type Mark = 'correct' | 'present' | 'absent'

const guesses = new Set(GUESSES)
for (const word of ANSWERS) guesses.add(word)

/** Days since 1970-01-01 for a local date key (2026-12-06). */
function dayNumber(dateKey: string): number {
  return Math.floor(Date.parse(`${dateKey}T12:00:00Z`) / 86_400_000)
}

/** The day's word: the answers in their fixed order, one a day, none twice before all have been. */
export function dailyWord(dateKey: string): string {
  const n = ANSWERS.length
  return ANSWERS[((dayNumber(dateKey) % n) + n) % n]
}

/** Typeset's number for the day (No. 1 on its first day, 2026-12-07). */
export function puzzleNumber(dateKey: string): number {
  return dayNumber(dateKey) - dayNumber('2026-12-06')
}

export function isWord(word: string): boolean {
  return guesses.has(word.toLowerCase())
}

/** Each letter's mark, a repeated letter counted as many times as the word has it. */
export function score(guess: string, answer: string): Mark[] {
  const g = guess.toLowerCase(), a = answer.toLowerCase()
  const marks: Mark[] = Array(LENGTH).fill('absent')
  const left = new Map<string, number>()
  for (let i = 0; i < LENGTH; i++) {
    if (g[i] === a[i]) marks[i] = 'correct'
    else left.set(a[i], (left.get(a[i]) ?? 0) + 1)
  }
  for (let i = 0; i < LENGTH; i++) {
    if (marks[i] === 'correct') continue
    const n = left.get(g[i]) ?? 0
    if (n > 0) { marks[i] = 'present'; left.set(g[i], n - 1) }
  }
  return marks
}

/** The best mark each letter has had (for the keyboard). */
export function letterMarks(played: readonly string[], answer: string): Record<string, Mark> {
  const rank: Record<Mark, number> = { absent: 0, present: 1, correct: 2 }
  const best: Record<string, Mark> = {}
  for (const word of played) {
    score(word, answer).forEach((mark, i) => {
      const letter = word[i]
      if (!best[letter] || rank[mark] > rank[best[letter]]) best[letter] = mark
    })
  }
  return best
}

export type TypesetDay = { date: string; guesses: string[] }
