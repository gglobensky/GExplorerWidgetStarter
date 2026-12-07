import { test } from 'node:test'
import assert from 'node:assert/strict'
import { classicNumber, fetchFunnies, funniesDue, parseComic, xkcdUrl } from '../funnies.ts'

const strip = (num: number, extra: Record<string, unknown> = {}) => ({ num, safe_title: `Strip ${num}`, title: `Strip ${num}`, alt: `Alt ${num}`, img: `https://imgs.xkcd.com/comics/strip_${num}.png`, year: '2026', month: '12', day: '4', ...extra })
const respond = (body: unknown, status = 200) => ({ ok: status < 400, status, statusText: '', text: async () => JSON.stringify(body) })

test('a strip is read; an interactive one or a picture elsewhere is not', () => {
  const c = parseComic(strip(3000))!
  assert.equal(c.title, 'Strip 3000')
  assert.equal(c.date, '2026-12-04')
  assert.equal(c.link, 'https://xkcd.com/3000/')
  assert.equal(parseComic(strip(1190, { extra_parts: { pre: '' } })), undefined)
  assert.equal(parseComic(strip(5, { img: 'https://example.com/x.png' })), undefined)
  assert.equal(parseComic({}), undefined)
})

test('the day\'s classic: the same number for a date, within the archive (not the last weeks)', () => {
  const a = classicNumber('2026-12-06', 3100)
  assert.equal(a, classicNumber('2026-12-06', 3100))
  assert.ok(a >= 1 && a <= 3088)
  assert.notEqual(classicNumber('2026-12-07', 3100), undefined)
})

test('fetched: today\'s strip and a classic, passing over 404 and an interactive one', async () => {
  const asked: string[] = []
  const start = classicNumber('2026-12-06', 3100)
  const fetchText = async (url: string) => {
    asked.push(url)
    if (url === xkcdUrl()) return respond(strip(3100))
    const num = Number(/xkcd\.com\/(\d+)\//.exec(url)![1])
    if (num === start) throw Object.assign(new Error('HTTP 404'), { status: 404 })
    if (num === start + 1) return respond(strip(num, { extra_parts: {} }))
    return respond(strip(num))
  }
  const day = await fetchFunnies(fetchText as any, '2026-12-06', 1, undefined)
  assert.equal(day.latest?.num, 3100)
  assert.equal(day.classic?.num, start + 2)
  assert.equal(asked.length, 4)
  // The same day again: the classic kept, only today's strip asked
  asked.length = 0
  const again = await fetchFunnies(fetchText as any, '2026-12-06', 2, day)
  assert.equal(again.classic?.num, start + 2)
  assert.deepEqual(asked, [xkcdUrl()])
})

test('a failure keeps what was kept, and says why', async () => {
  const before = await fetchFunnies((async () => respond(strip(10))) as any, '2026-12-05', 1)
  const day = await fetchFunnies((async () => { throw new Error('offline') }) as any, '2026-12-06', 2, before)
  assert.equal(day.latest?.num, 10)
  assert.equal(day.date, '2026-12-05')
  assert.match(day.error ?? '', /offline/)
  assert.equal(funniesDue(day, '2026-12-06'), true)
  assert.equal(funniesDue(before, '2026-12-05'), false)
})
