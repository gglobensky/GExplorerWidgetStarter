import { COMMON4, WORDS4 } from './words4.ts'

// 0.9.0 (design batch B): the word ladder: from one word to another, changing one letter a step, every step a word.
// The day's ladder is made offline from the date (the same for everyone): a common word, and another four or five
// steps away through common words only (its par, and the way shown on request).

const playable = new Set(WORDS4)
for (const w of COMMON4) playable.add(w)
const common = new Set(COMMON4)

export type Ladder = { start: string; end: string; par: number; way: string[] }
export type LadderDay = { date: string; steps: string[]; revealed: boolean }

export function isLadderWord(word: string): boolean {
  return playable.has(word.toLowerCase())
}

/** Exactly one letter changed. */
export function oneApart(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i] && ++diff > 1) return false
  return diff === 1
}

// The common words' neighbours, by pattern ("w_rd" → word, ward, wird…)
let patterns: Map<string, string[]> | undefined
function neighbours(word: string): string[] {
  if (!patterns) {
    patterns = new Map()
    for (const w of COMMON4) for (let i = 0; i < 4; i++) {
      const key = `${w.slice(0, i)}_${w.slice(i + 1)}`
      const list = patterns.get(key)
      if (list) list.push(w); else patterns.set(key, [w])
    }
  }
  const out: string[] = []
  for (let i = 0; i < 4; i++) for (const w of patterns.get(`${word.slice(0, i)}_${word.slice(i + 1)}`) ?? []) if (w !== word) out.push(w)
  return out
}

/** The shortest way between two words through common words (start and end included), or undefined. */
export function shortestWay(from: string, to: string): string[] | undefined {
  const back = new Map<string, string>([[from, '']])
  const queue = [from]
  for (let head = 0; head < queue.length; head++) {
    const word = queue[head]
    if (word === to) {
      const way = [to]
      for (let w = back.get(to)!; w; w = back.get(w)!) way.unshift(w)
      return way
    }
    for (const next of neighbours(word)) if (!back.has(next)) { back.set(next, word); queue.push(next) }
  }
  return undefined
}

function seeded(text: string): () => number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619) }
  let s = h >>> 0
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

/** The day's ladder: the same for everyone on a date. */
export function dailyLadder(dateKey: string): Ladder {
  const random = seeded(`ladder:${dateKey}`)
  for (let attempt = 0; attempt < 200; attempt++) {
    const start = COMMON4[Math.floor(random() * COMMON4.length)]
    // Every common word by its distance from the start
    const dist = new Map<string, number>([[start, 0]])
    const queue = [start]
    for (let head = 0; head < queue.length; head++) {
      const w = queue[head]
      const d = dist.get(w)!
      if (d >= 5) continue
      for (const n of neighbours(w)) if (!dist.has(n)) { dist.set(n, d + 1); queue.push(n) }
    }
    for (const par of [4, 5]) {
      const ends = [...dist].filter(([, d]) => d === par).map(([w]) => w).sort()
      if (!ends.length) continue
      const end = ends[Math.floor(random() * ends.length)]
      const way = shortestWay(start, end)
      if (way && way.length - 1 === par) return { start, end, par, way }
    }
  }
  return { start: 'cold', end: 'warm', par: 4, way: shortestWay('cold', 'warm') ?? ['cold', 'cord', 'card', 'ward', 'warm'] }
}

export function isCommon(word: string): boolean {
  return common.has(word)
}
