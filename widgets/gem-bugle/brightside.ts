import type { BugleItem } from './model'
import type { Story } from './importance'

// 0.5.0 (Guillaume, 2026-12-06): "in the current times, it's important to have an uplifting news a day at least".
// One story, chosen once a day and kept for the day: from the good-news desks first (published in the last 48 h,
// with a picture and an excerpt preferred, none shown in the last 7 days); else the warmest headline of the edition,
// with anything grim left out; else no box.

export type BrightPick = { dateKey: string; item: BugleItem; from: 'desk' | 'edition'; recent: string[] }

const HOUR = 3_600_000
const WARM = /\b(rescued?|saved?|reunit\w*|recover\w*|cure[sd]?|breakthrough|restor\w*|thriv\w*|celebrat\w*|record[- ]breaking|kindness|volunteer\w*|donat\w*|wins?|won|hope\w*|heal\w*|clean\w*|protect\w*|discover\w*|first[- ]ever|returns?|bloom\w*|hatch\w*|adopt\w*|gift\w*|honou?r\w*|uplift\w*|inspir\w*)\b/i
const GRIM = /\b(dies?|died|dead|deaths?|kill\w*|murder\w*|war|wars|attack\w*|shoot\w*|shot|crash\w*|bomb\w*|terror\w*|abuse\w*|assault\w*|victims?|fatal\w*|disaster\w*|flood\w*|fire|fires|wildfire\w*|missing|injur\w*|arrest\w*|charged|sentenc\w*|lawsuit|sued|scandal|crisis|layoffs?|recession|outbreak|pandemic|cancer|hostage\w*|wounded|tragic\w*|grief|mourn\w*|funeral|collaps\w*)\b/i

function key(item: BugleItem): string {
  return `${item.sourceId}:${item.id}`
}

export function pickBrightSide(items: readonly BugleItem[], stories: readonly Story[], dateKey: string, now: number, previous?: BrightPick): BrightPick | undefined {
  if (previous && previous.dateKey === dateKey) return previous
  const recent = (previous?.recent ?? []).slice(0, 7)
  const shown = new Set(recent)
  const fresh = (item: BugleItem) => !item.publishedAt || now - item.publishedAt < 48 * HOUR
  const desk = items
    .filter(item => item.section === 'brightside' && fresh(item) && !shown.has(key(item)) && !GRIM.test(item.title))
    .sort((a, b) => score(b) - score(a))[0]
  if (desk) return { dateKey, item: desk, from: 'desk', recent: [key(desk), ...recent].slice(0, 7) }
  const warm = stories
    .map(story => story.lead)
    .filter(item => fresh(item) && !shown.has(key(item)) && WARM.test(item.title) && !GRIM.test(`${item.title} ${item.summary ?? ''}`))[0]
  if (warm) return { dateKey, item: warm, from: 'edition', recent: [key(warm), ...recent].slice(0, 7) }
  return undefined

  function score(item: BugleItem): number {
    const age = item.publishedAt ? (now - item.publishedAt) / HOUR : 24
    return (item.imageUrl ? 2 : 0) + (item.summary ? 1 : 0) - age / 24
  }
}
