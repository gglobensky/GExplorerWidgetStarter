import { PROVERBS } from './proverbs.ts'

// 0.10.0 (design batch B): the cryptogram: the day's saying with each letter replaced by another (the same letter
// always by the same one, never by itself). Made offline from the date, the same for everyone.

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
export type Cryptogram = { plain: string; cipher: string; key: Record<string, string> }
export type CryptogramDay = { date: string; guesses: Record<string, string>; hints: string[] }

function seeded(text: string): () => number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619) }
  let s = h >>> 0
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

function dayNumber(dateKey: string): number {
  return Math.floor(Date.parse(`${dateKey}T12:00:00Z`) / 86_400_000)
}

// The sayings in a fixed order (one a day, none twice before all have been)
const ORDER = (() => {
  const order = PROVERBS.map((_, i) => i)
  const random = seeded('proverbs')
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]] }
  return order
})()

/** The day's cryptogram: plain (upper case), cipher, and the key (cipher letter → plain letter). */
export function dailyCryptogram(dateKey: string): Cryptogram {
  const n = ORDER.length
  const plain = PROVERBS[ORDER[((dayNumber(dateKey) % n) + n) % n]].toUpperCase()
  const random = seeded(`cipher:${dateKey}`)
  // A shuffled alphabet with no letter left in its place (a derangement)
  let shuffled: string[]
  do {
    shuffled = ALPHABET.split('')
    for (let i = shuffled.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]] }
  } while (shuffled.some((c, i) => c === ALPHABET[i]))
  const encode: Record<string, string> = {}
  const key: Record<string, string> = {}
  ALPHABET.split('').forEach((c, i) => { encode[c] = shuffled[i]; key[shuffled[i]] = c })
  const cipher = plain.replace(/[A-Z]/g, c => encode[c])
  return { plain, cipher, key }
}

/** Solved when every cipher letter in the saying has its right plain letter. */
export function solved(c: Cryptogram, guesses: Record<string, string>): boolean {
  return [...new Set(c.cipher.replace(/[^A-Z]/g, ''))].every(x => guesses[x] === c.key[x])
}
