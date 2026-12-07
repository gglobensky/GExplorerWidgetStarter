import type { FeedItem } from '../model'
import { httpsUrl, list, readJson, record, text, type Desk } from './desk.ts'

// 0.5.0: Hacker News' front page, through its official search API (Algolia, linked from the site's footer): one
// request, with points. Stories point at other outlets, so the desk is an aggregator (never the story shown first).
const ENDPOINT = 'https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=30'

export function parseHackerNews(value: unknown): FeedItem[] {
  return list(record(value).hits).flatMap(entry => {
    const hit = record(entry)
    const id = typeof hit.objectID === 'string' ? hit.objectID : undefined
    const title = text(hit.title, 300)
    if (!id || !title) return []
    const discussion = `https://news.ycombinator.com/item?id=${encodeURIComponent(id)}`
    const points = Number.isFinite(hit.points) ? Math.max(0, hit.points as number) : 0
    return [{
      id: `hn:${id}`,
      title,
      url: httpsUrl(hit.url) ?? discussion,
      ...(Number.isFinite(hit.created_at_i) ? { publishedAt: (hit.created_at_i as number) * 1000 } : {}),
      ...(text(hit.author, 80) ? { author: text(hit.author, 80) } : {}),
      categories: ['technology'],
      outlet: 'Hacker News',
      // 10 points: 1, 100: 2, 1000: 3
      weight: Math.min(3, Math.log10(points + 1)),
      aggregator: true,
    }]
  })
}

export const HACKER_NEWS_DESK: Desk = {
  id: 'hackernews',
  title: 'Hacker News',
  publisher: 'Y Combinator',
  description: 'The technology stories readers of Hacker News are voting up.',
  siteUrl: 'https://news.ycombinator.com/',
  endpoint: ENDPOINT,
  section: 'technology',
  display: 'headlines',
  async load(fetchText) {
    return { items: parseHackerNews(await readJson(fetchText, ENDPOINT, 'Hacker News')) }
  },
}
