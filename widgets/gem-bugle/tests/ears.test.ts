import { test } from 'node:test'
import assert from 'node:assert/strict'
import { degrees, earPlace, findPlace, fetchEarWeather, sportsEar, teamsOf, weatherDue, weatherEar, WEATHER_STALE_MS, type WeatherDoc } from '../ears.ts'
import type { Game, ScoresDay } from '../sports.ts'

const noon = (key: string) => new Date(`${key}T12:00:00`).getTime()
const evening = (key: string, hour = 19) => new Date(`${key}T${hour}:00:00`).getTime()
const side = (name: string, short: string, full: string, score?: number, winner?: boolean) => ({ name, short, full, score, winner })
const game = (over: Partial<Game> & Pick<Game, 'id' | 'dateKey' | 'state'>): Game => ({
  league: 'nhl', detail: '', away: side('Maple Leafs', 'TOR', 'Toronto Maple Leafs'), home: side('Canadiens', 'MTL', 'Montréal Canadiens'), ...over,
})
const day = (games: Game[]): ScoresDay => ({ version: 1, fetchedAt: 0, today: '2026-12-07', yesterday: '2026-12-06', boards: [{ league: 'nhl', games }] })
const json = (body: unknown) => async () => ({ ok: true, status: 200, statusText: '', text: async () => JSON.stringify(body) })

test('the weather ear: its place, its sky, the day’s high and low, in the reader’s unit', () => {
  const report = { place: 'Montréal', fetchedAt: 0, timezone: 'America/Toronto', temperature: -3.4, code: 73, isDay: true, high: 1.2, low: -7.8 }
  assert.deepEqual({ ...weatherEar(report, 'C'), title: undefined }, { kicker: 'Montréal', line: '−3° · Snow', detail: 'High 1° · low −8°', title: undefined })
  assert.equal(weatherEar(report, 'F')!.line, '26° · Snow')
  assert.equal(weatherEar({ ...report, code: 0, isDay: false }, 'C')!.line, '−3° · Clear')
  assert.equal(degrees(null, 'C'), '—')
})

test('the place: the setting’s once found, else the city GEM Shell gave; asked again after 30 minutes', () => {
  const located = { name: 'Laval', latitude: 45.6, longitude: -73.7 }
  const found = { name: 'Portland', region: 'Maine', latitude: 43.7, longitude: -70.3 }
  const doc: WeatherDoc = { version: 1, located, query: 'Portland, Maine', found, report: { place: 'Portland', fetchedAt: 1000, timezone: 'UTC', temperature: 0, code: 0, isDay: true, high: 0, low: 0 } }
  assert.equal(earPlace(doc, ''), located)
  assert.equal(earPlace(doc, 'Portland, Maine'), found)
  assert.equal(earPlace(doc, 'Boston'), undefined)                    // not looked up yet
  assert.equal(weatherDue(doc, found, 1000 + WEATHER_STALE_MS - 1), false)
  assert.equal(weatherDue(doc, found, 1000 + WEATHER_STALE_MS + 1), true)
  assert.equal(weatherDue(doc, located, 2000), true)                    // another place
})

test('Open-Meteo: "Portland, Maine" finds the one in Maine; the forecast read', async () => {
  const places = { results: [
    { name: 'Portland', admin1: 'Oregon', country: 'United States', latitude: 45.5, longitude: -122.7 },
    { name: 'Portland', admin1: 'Maine', country: 'United States', latitude: 43.7, longitude: -70.3 },
  ] }
  assert.equal((await findPlace(json(places) as any, 'Portland, Maine'))!.region, 'Maine')
  assert.equal((await findPlace(json(places) as any, 'portland'))!.region, 'Oregon')
  assert.equal(await findPlace(json({}) as any, 'Nowhere'), null)
  const r = await fetchEarWeather(json({ timezone: 'America/Toronto', current: { temperature_2m: 2, weather_code: 61, is_day: 0 }, daily: { temperature_2m_max: [4], temperature_2m_min: [-1] } }) as any, { name: 'X', latitude: 1, longitude: 1 }, 5)
  assert.deepEqual(r, { fetchedAt: 5, timezone: 'America/Toronto', temperature: 2, code: 61, isDay: false, high: 4, low: -1 })
})

test('the sports ear: the reader’s team first (now, tonight, last night), else a game on or last night’s result', () => {
  const lastNight = game({ id: 'y', dateKey: '2026-12-06', state: 'final', detail: 'Final/OT', away: side('Maple Leafs', 'TOR', 'Toronto Maple Leafs', 2, false), home: side('Canadiens', 'MTL', 'Montréal Canadiens', 3, true) })
  const other = game({ id: 'o', dateKey: '2026-12-06', state: 'final', detail: 'Final', away: side('Bruins', 'BOS', 'Boston Bruins', 4, true), home: side('Rangers', 'NYR', 'New York Rangers', 1, false) })
  const tonight = game({ id: 't', dateKey: '2026-12-07', state: 'scheduled', startsAt: evening('2026-12-07'), away: side('Canadiens', 'MTL', 'Montréal Canadiens'), home: side('Bruins', 'BOS', 'Boston Bruins') })
  const live = game({ id: 'l', dateKey: '2026-12-07', state: 'live', detail: '2nd 12:41', away: side('Oilers', 'EDM', 'Edmonton Oilers', 1), home: side('Flames', 'CGY', 'Calgary Flames', 2) })
  const at = noon('2026-12-07')
  // the team (by its city, accents aside): tonight's game before last night's result
  const mine = sportsEar(day([other, lastNight, tonight, live]), ['nhl'], teamsOf('montreal'), at)!
  assert.equal(mine.kicker, 'Tonight · NHL'); assert.equal(mine.line, 'Canadiens at Bruins')
  // without tonight's: last night's, the winner first
  assert.deepEqual(sportsEar(day([other, lastNight]), ['nhl'], teamsOf('MTL'), at), { kicker: 'Last night · NHL', line: 'Canadiens 3, Maple Leafs 2', lines: ['Canadiens 3', 'Maple Leafs 2'], detail: 'Final/OT' })
  // no team: a game on now first, else last night's first result
  assert.equal(sportsEar(day([other, lastNight, live]), ['nhl'], [], at)!.line, 'Oilers 1, Flames 2')
  assert.equal(sportsEar(day([other, lastNight]), ['nhl'], [], at)!.line, 'Bruins 4, Rangers 1')
  // a team with no game near: the general ear; a league turned off: nothing from it
  assert.equal(sportsEar(day([other]), ['nhl'], teamsOf('Expos'), at)!.line, 'Bruins 4, Rangers 1')
  assert.equal(sportsEar(day([other]), ['mlb'], [], at), null)
  assert.equal(sportsEar(undefined, ['nhl'], [], at), null)
})

test('0.20.1: the picker’s full names match however the scores spell them; a club’s city doesn’t take the other team', async () => {
  const { teamKey } = await import('../ears.ts')
  const { TEAMS } = await import('../teams.ts')
  assert.equal(teamKey('D.C. United'), 'dc united')
  assert.equal(teamKey('Atlanta United FC'), teamKey('Atlanta United'))
  assert.equal(teamKey('Montréal Canadiens'), 'montreal canadiens')
  const at = noon('2026-12-07')
  const habs = game({ id: 'h', dateKey: '2026-12-06', state: 'final', detail: 'Final', away: side('Maple Leafs', 'TOR', 'Toronto Maple Leafs', 2, false), home: side('Canadiens', 'MTL', 'Montréal Canadiens', 3, true) })
  const cf = game({ id: 'c', league: 'mls', dateKey: '2026-12-06', state: 'final', detail: 'FT', away: side('CF Montréal', 'MTL', 'CF Montréal', 1, true), home: side('Toronto FC', 'TOR', 'Toronto FC', 0, false) })
  const both: ScoresDay = { version: 1, fetchedAt: 0, today: '2026-12-07', yesterday: '2026-12-06', boards: [{ league: 'nhl', games: [habs] }, { league: 'mls', games: [cf] }] }
  assert.equal(sportsEar(both, ['nhl', 'mls'], teamsOf('CF Montréal'), at)!.line, 'CF Montréal 1, Toronto FC 0')
  assert.equal(sportsEar(both, ['nhl', 'mls'], teamsOf('Montréal Canadiens'), at)!.line, 'Canadiens 3, Maple Leafs 2')
  // every listed team is its own (no two alike once compared)
  const keys = Object.values(TEAMS).flat().map(teamKey)
  assert.equal(new Set(keys).size, keys.length)
})
