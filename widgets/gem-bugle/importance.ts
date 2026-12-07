import type { BugleItem, BugleSection, WikiArticle } from './model'

// 0.5.0 (Guillaume, 2026-12-06): the front page by importance, not by time. Stories from every source are grouped when
// their headlines name the same things, and a group scores by how many outlets cover it (GDELT counts each outlet it
// saw), what the sources themselves rate it (Wikipedia's In the news, Hacker News' points), how many people read about
// it on Wikipedia today, and how fresh it is. The Bright Side's stories are kept for their own box.

export type Story = {
  id: string
  /** The item shown: an outlet's own story with an excerpt and a picture when there is one. */
  lead: BugleItem
  items: BugleItem[]
  /** Every outlet that covered it, the lead's first. */
  outlets: string[]
  score: number
  section: BugleSection
}

const STOP = new Set(`a an the and or but nor for yet so of in on at to from by with without into onto over under after before
about above below between among against through during since until upon via per as is are was were be been being am do does
did doing has have had having will would shall should can could may might must not no it its it's this that these those
there here their they them he him his she her we our you your i me my who whom whose which what when where why how than then
also just more most less least very new news says said say amid out up down off all any each few many much some such only own
same other another again once now still even ever both either neither one two three first last next back get gets got make
makes made take takes took report reports reported live update updates watch video photos opinion analysis week today
year years day days time times us`.split(/\s+/))

type Tokens = { all: Map<string, number>; total: number; proper: Set<string> }

function stem(word: string): string {
  let w = word.replace(/['’]s$/, '')
  if (w.length > 4 && w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us') && !w.endsWith('is')) w = w.slice(0, -1)
  return w
}

export function tokens(title: string): Tokens {
  const all = new Map<string, number>()
  const proper = new Set<string>()
  const words = title.split(/[^\p{L}\p{N}'’]+/u).filter(Boolean)
  words.forEach((raw, index) => {
    const lower = stem(raw.toLowerCase())
    if (STOP.has(lower)) return
    const digits = /^\p{N}+$/u.test(lower)
    if (lower.length < 3 && !(digits && lower.length >= 2)) return
    // A capital not at the start of the headline (or an acronym): a name, worth more
    const isProper = (index > 0 && /^\p{Lu}/u.test(raw)) || (raw.length >= 2 && raw === raw.toUpperCase() && /\p{L}/u.test(raw))
    const weight = isProper ? 2 : 1
    all.set(lower, Math.max(all.get(lower) ?? 0, weight))
    if (isProper) proper.add(lower)
  })
  let total = 0
  for (const w of all.values()) total += w
  return { all, total, proper }
}

/** Two headlines about the same thing: at least two shared words making up a fair share of the shorter one. */
export function sameStory(a: Tokens, b: Tokens): boolean {
  let shared = 0
  let weight = 0
  let names = 0
  for (const [word, w] of a.all) {
    const other = b.all.get(word)
    if (other === undefined) continue
    shared++
    weight += Math.min(w, other)
    if (a.proper.has(word) && b.proper.has(word)) names++
  }
  if (shared < 2) return false
  const ratio = weight / Math.max(1, Math.min(a.total, b.total))
  return ratio >= 0.45 || names >= 3
}

function outletOf(item: BugleItem): string {
  return item.outlet ?? item.sourceTitle
}

function leadScore(item: BugleItem): number {
  return (item.aggregator ? 0 : 4) + (item.summary ? 2 : 0) + (item.imageUrl ? 1 : 0) + (item.display === 'summary' ? 1 : 0)
}

const HOUR = 3_600_000
const FRESH = 18 // hours for a story's weight to halve
const WINDOW = 72 // hours: older stories don't make the front

export function rankStories(items: readonly BugleItem[], now: number, mostRead: readonly WikiArticle[] = []): Story[] {
  const pool = items.filter(item => item.section !== 'brightside' && (!item.publishedAt || now - item.publishedAt < WINDOW * HOUR))
  const toks = pool.map(item => tokens(item.title))

  // Group: union-find over pairs that share a word (an index by word keeps it to the plausible pairs)
  const parent = pool.map((_, i) => i)
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])))
  const byWord = new Map<string, number[]>()
  toks.forEach((t, i) => { for (const word of t.all.keys()) (byWord.get(word) ?? byWord.set(word, []).get(word)!).push(i) })
  const tried = new Set<number>()
  for (const list of byWord.values()) {
    if (list.length > 60) continue // a word in everything says nothing
    for (let x = 0; x < list.length; x++) for (let y = x + 1; y < list.length; y++) {
      const a = list[x], b = list[y]
      const key = a * 4096 + b
      if (tried.has(key)) continue
      tried.add(key)
      if (find(a) !== find(b) && sameStory(toks[a], toks[b])) parent[find(a)] = find(b)
    }
  }
  const groups = new Map<number, number[]>()
  pool.forEach((_, i) => { const r = find(i); (groups.get(r) ?? groups.set(r, []).get(r)!).push(i) })

  const reads = mostRead.flatMap(article => {
    const t = tokens(article.title)
    return t.all.size && article.views ? [{ words: [...t.all.keys()], views: article.views }] : []
  })

  const stories: Story[] = []
  for (const members of groups.values()) {
    const group = members.map(i => pool[i])
    const words = new Set<string>()
    for (const i of members) for (const w of toks[i].all.keys()) words.add(w)
    const lead = [...group].sort((a, b) => leadScore(b) - leadScore(a) || (b.publishedAt ?? 0) - (a.publishedAt ?? 0))[0]
    const outlets = [...new Set([outletOf(lead), ...group.map(outletOf)])]
    const rated = Math.max(0, ...group.map(i => i.weight ?? 0))
    const read = Math.max(0, ...reads.filter(r => r.words.every(w => words.has(w))).map(r => Math.log10(r.views) / 2))
    const newest = Math.max(0, ...group.map(i => i.publishedAt ?? 0))
    const age = newest ? Math.max(0, now - newest) / HOUR : FRESH
    const onlyAggregators = group.every(i => i.aggregator)
    const score = (outlets.length + rated + read) * Math.pow(0.5, age / FRESH) * (onlyAggregators ? 0.5 : 1)
    const sections = group.map(i => i.section).filter(s => s !== 'latest')
    const section = lead.section !== 'latest' ? lead.section : (mostCommon(sections) ?? 'latest')
    stories.push({ id: `${lead.sourceId}:${lead.id}`, lead, items: group, outlets, score, section })
  }
  return stories.sort((a, b) => b.score - a.score || (b.lead.publishedAt ?? 0) - (a.lead.publishedAt ?? 0))
}

function mostCommon<T>(values: T[]): T | undefined {
  const counts = new Map<T, number>()
  let best: T | undefined
  let top = 0
  for (const v of values) {
    const n = (counts.get(v) ?? 0) + 1
    counts.set(v, n)
    if (n > top) { top = n; best = v }
  }
  return best
}
