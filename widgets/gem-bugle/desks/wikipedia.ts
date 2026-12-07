import type { FeedItem, WikiArticle, WikiDay, WikiOnThisDay, WikiPicture } from '../model'
import { httpsUrl, list, readJson, record, text, type Desk } from './desk.ts'

// 0.5.0: Wikipedia's daily feed (Wikifeeds), on each wiki's own path: the api.wikimedia.org copies are deprecated from
// July 2026. One request a day gives In the news, today's featured article, most read, the picture of the day and On
// this day. Content CC BY-SA (credited in the colophon and in entry.ts).
const ENDPOINT = 'https://en.wikipedia.org/api/rest_v1/feed/featured/'
// Wikimedia asks every client to name itself.
// 0.12.1: GEM Shell's contact address, as Wikimedia's User-Agent policy asks
const HEADERS = { 'Api-User-Agent': 'GEM-Bugle/0.12 (GEM Shell news widget; gemshell.software@gmail.com)' }

function article(value: unknown): WikiArticle | undefined {
  const page = record(value)
  const title = text(record(page.titles).normalized, 200) ?? text(page.title, 200)
  const url = httpsUrl(record(record(page.content_urls).desktop).page)
  if (!title || !url) return undefined
  // Pages that aren't articles (Main Page, Special:, File:…) are left out
  if (/^(main page|special:|file:|wikipedia:|portal:|help:|talk:)/i.test(title)) return undefined
  return {
    title,
    url,
    ...(text(page.extract, 700) ? { extract: text(page.extract, 700) } : {}),
    ...(httpsUrl(record(page.thumbnail).source) ? { imageUrl: httpsUrl(record(page.thumbnail).source) } : {}),
    ...(Number.isFinite(page.views) ? { views: page.views as number } : {}),
  }
}

function picture(value: unknown): WikiPicture | undefined {
  const image = record(value)
  const imageUrl = httpsUrl(record(image.thumbnail).source) ?? httpsUrl(record(image.image).source)
  const url = httpsUrl(image.file_page)
  const title = text(image.title, 200)?.replace(/^File:/i, '').replace(/\.[a-z0-9]{2,5}$/i, '')
  if (!imageUrl || !url || !title) return undefined
  const artist = text(record(image.artist).text, 160)
  return {
    title,
    url,
    imageUrl,
    ...(text(record(image.description).text, 500) ? { description: text(record(image.description).text, 500) } : {}),
    ...(artist || text(record(image.credit).text, 160) ? { credit: artist ?? text(record(image.credit).text, 160) } : {}),
    ...(text(record(image.license).type, 60) ? { license: text(record(image.license).type, 60) } : {}),
  }
}

/** In the news: each story is a sentence of HTML; its bold link is the article it's about. */
function newsItems(value: unknown, dateKey: string, now: number): FeedItem[] {
  return list(value).slice(0, 8).flatMap((entry, index) => {
    const story = record(entry)
    const html = typeof story.story === 'string' ? story.story : ''
    const title = text(html, 300)
    if (!title) return []
    const links = list(story.links).map(record)
    const bold = /<b>\s*<a[^>]*href="\.\/([^"#?]+)/i.exec(html)?.[1]
    const boldTitle = bold ? decodeURIComponent(bold).replace(/_/g, ' ') : undefined
    const link = links.find(l => record(l.titles).canonical === bold || record(l.titles).normalized === boldTitle) ?? links[0]
    const about = link ? article(link) : undefined
    if (!about) return []
    return [{
      id: `wikipedia-itn:${dateKey}:${about.title}`,
      title,
      url: about.url,
      publishedAt: now - index * 60_000,
      ...(about.extract ? { summary: about.extract } : {}),
      categories: ['world'],
      ...(about.imageUrl ? { imageUrl: about.imageUrl } : {}),
      outlet: 'Wikipedia',
      weight: 3,
      aggregator: true,
    }]
  })
}

function onThisDay(value: unknown): WikiOnThisDay[] {
  return list(value).flatMap(entry => {
    const event = record(entry)
    const line = text(event.text, 400)
    if (!line || !Number.isFinite(event.year)) return []
    const page = list(event.pages).map(article).find(Boolean)
    return [{ year: event.year as number, text: line, ...(page ? { url: page.url } : {}) }]
  }).sort((a, b) => b.year - a.year).slice(0, 6)
}

export function parseWikipediaDay(value: unknown, dateKey: string, now: number): { items: FeedItem[]; wiki: WikiDay } {
  const root = record(value)
  const featured = article(root.tfa)
  const pic = picture(root.image)
  return {
    items: newsItems(root.news, dateKey, now),
    wiki: {
      dateKey,
      ...(featured ? { featured } : {}),
      ...(pic ? { picture: pic } : {}),
      mostRead: list(record(root.mostread).articles).map(article).filter((a): a is WikiArticle => !!a).slice(0, 10),
      onThisDay: onThisDay(root.onthisday),
    },
  }
}

export const WIKIPEDIA_DESK: Desk = {
  id: 'wikipedia',
  title: 'Wikipedia',
  publisher: 'Wikimedia Foundation',
  description: 'In the news, today’s featured article, most read, picture of the day and on this day.',
  siteUrl: 'https://en.wikipedia.org/wiki/Main_Page',
  endpoint: ENDPOINT,
  section: 'world',
  display: 'summary',
  async load(fetchText, ctx) {
    const [y, m, d] = ctx.dateKey.split('-')
    const value = await readJson(fetchText, `${ENDPOINT}${y}/${m}/${d}`, 'Wikipedia', HEADERS)
    return parseWikipediaDay(value, ctx.dateKey, ctx.now)
  },
}
