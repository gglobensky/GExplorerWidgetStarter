import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fetchScores, orderGames, parseCfl, parseEspn, parseMlb, parseNhl, scoreDays, scoresDue, scoreUrls } from '../sports.ts'
import { localDateKey } from '../daily.ts'

const noon = (key: string) => new Date(`${key}T12:00:00`).getTime()
const at = (key: string, hour: number) => new Date(`${key}T${String(hour).padStart(2, '0')}:00:00`).toISOString()

test('today and yesterday, by the local calendar', () => {
  assert.deepEqual(scoreDays(noon('2026-03-01')), { today: '2026-03-01', yesterday: '2026-02-28' })
  assert.deepEqual(scoreDays(noon('2027-01-01')), { today: '2027-01-01', yesterday: '2026-12-31' })
})

test('NHL: finals with OT, live periods, intermissions and postponements', () => {
  const games = parseNhl({
    games: [
      { id: 1, startTimeUTC: at('2026-12-05', 19), gameState: 'OFF', gameScheduleState: 'OK', gameOutcome: { lastPeriodType: 'OT' }, periodDescriptor: { number: 4, periodType: 'OT' }, awayTeam: { abbrev: 'TOR', commonName: { default: 'Maple Leafs' }, placeName: { default: 'Toronto' }, score: 3 }, homeTeam: { abbrev: 'MTL', commonName: { default: 'Canadiens' }, placeName: { default: 'Montréal' }, score: 2 }, gameCenterLink: '/gamecenter/tor-vs-mtl/2026/12/05/1' },
      { id: 2, startTimeUTC: at('2026-12-06', 19), gameState: 'LIVE', periodDescriptor: { number: 2, periodType: 'REG' }, clock: { timeRemaining: '12:41', inIntermission: false }, awayTeam: { abbrev: 'BOS', score: 1 }, homeTeam: { abbrev: 'NYR', score: 1 } },
      { id: 3, startTimeUTC: at('2026-12-06', 20), gameState: 'LIVE', periodDescriptor: { number: 1, periodType: 'REG' }, clock: { inIntermission: true }, awayTeam: { abbrev: 'EDM' }, homeTeam: { abbrev: 'CGY' } },
      { id: 4, startTimeUTC: at('2026-12-06', 21), gameState: 'FUT', gameScheduleState: 'PPD', awayTeam: { abbrev: 'VAN' }, homeTeam: { abbrev: 'SEA' } },
    ],
  }, '2026-12-06')
  assert.equal(games[0].detail, 'Final/OT')
  assert.equal(games[0].away.winner, true)
  assert.equal(games[0].away.full, 'Toronto Maple Leafs')
  assert.equal(games[0].dateKey, '2026-12-05')
  assert.equal(games[0].url, 'https://www.nhl.com/gamecenter/tor-vs-mtl/2026/12/05/1')
  assert.equal(games[1].detail, '2nd 12:41')
  assert.equal(games[1].state, 'live')
  assert.equal(games[2].detail, 'End of 1st')
  assert.deepEqual([games[3].state, games[3].detail], ['off', 'Postponed'])
})

test('MLB: extra innings, live halves, winners from the source', () => {
  const games = parseMlb({
    dates: [{ games: [
      { gamePk: 7, gameDate: at('2026-06-01', 19), status: { abstractGameState: 'Final', detailedState: 'Final' }, linescore: { currentInning: 11, scheduledInnings: 9 }, teams: { away: { team: { name: 'Toronto Blue Jays', teamName: 'Blue Jays', abbreviation: 'TOR' }, score: 5, isWinner: true }, home: { team: { name: 'New York Yankees', teamName: 'Yankees', abbreviation: 'NYY' }, score: 4, isWinner: false } } },
      { gamePk: 8, gameDate: at('2026-06-02', 19), status: { abstractGameState: 'Live', detailedState: 'In Progress' }, linescore: { currentInning: 7, inningHalf: 'Bottom' }, teams: { away: { team: { name: 'A' }, score: 0 }, home: { team: { name: 'B' }, score: 2 } } },
      { gamePk: 9, gameDate: at('2026-06-02', 20), status: { abstractGameState: 'Preview', detailedState: 'Postponed' }, teams: { away: { team: { name: 'C' } }, home: { team: { name: 'D' } } } },
    ] }],
  })
  assert.deepEqual(games.map(g => g.detail), ['Final/11', 'Bottom 7th', 'Postponed'])
  assert.equal(games[0].away.name, 'Blue Jays')
  assert.equal(games[0].away.winner, true)
  assert.equal(games[0].url, 'https://www.mlb.com/gameday/7')
})

test('ESPN: states from the status type, no scores before kickoff, the game page link', () => {
  const competitor = (side: 'home' | 'away', name: string, score: string, winner?: boolean) => ({ homeAway: side, score, ...(winner === undefined ? {} : { winner }), team: { displayName: `City ${name}`, shortDisplayName: name, abbreviation: name.slice(0, 3).toUpperCase() } })
  const games = parseEspn({
    events: [
      { id: '10', date: at('2026-12-06', 13), links: [{ rel: ['summary', 'desktop', 'event'], href: 'https://www.espn.com/nfl/game/_/gameId/10' }], competitions: [{ status: { type: { name: 'STATUS_FINAL', state: 'post', completed: true, shortDetail: 'Final/OT' } }, competitors: [competitor('home', 'Bills', '27', true), competitor('away', 'Jets', '24', false)] }] },
      { id: '11', date: at('2026-12-06', 16), competitions: [{ status: { type: { name: 'STATUS_IN_PROGRESS', state: 'in', shortDetail: '3rd 4:12' } }, competitors: [competitor('home', 'Lions', '10'), competitor('away', 'Bears', '14')] }] },
      { id: '12', date: at('2026-12-06', 20), competitions: [{ status: { type: { name: 'STATUS_SCHEDULED', state: 'pre', shortDetail: '12/6 - 8:20 PM EST' } }, competitors: [competitor('home', 'Packers', '0'), competitor('away', 'Vikings', '0')] }] },
    ],
  }, 'nfl')
  assert.deepEqual(games.map(g => g.state), ['final', 'live', 'scheduled'])
  assert.deepEqual([games[0].away.name, games[0].away.score, games[0].home.winner], ['Jets', 24, true])
  assert.equal(games[0].url, 'https://www.espn.com/nfl/game/_/gameId/10')
  assert.equal(games[1].detail, '3rd 4:12')
  assert.equal(games[2].home.score, undefined)
})

test('today first (live, to come, over), then yesterday; other days left out', () => {
  const days = { today: '2026-12-06', yesterday: '2026-12-05' }
  const g = (id: string, dateKey: string, state: 'live' | 'final' | 'scheduled', h: number) => ({ id, league: 'nhl' as const, dateKey, state, startsAt: new Date(`${dateKey}T${h}:00:00`).getTime(), detail: '', away: { name: 'A', short: 'A', full: 'A' }, home: { name: 'B', short: 'B', full: 'B' } })
  const ordered = orderGames([g('y', '2026-12-05', 'final', 19), g('t1', '2026-12-06', 'final', 13), g('t2', '2026-12-06', 'scheduled', 19), g('t3', '2026-12-06', 'live', 16), g('old', '2026-12-04', 'final', 19)], days)
  assert.deepEqual(ordered.map(x => x.id), ['t3', 't2', 't1', 'y'])
})

test('addresses: one request for both days at MLB, one a day elsewhere (ESPN refuses ranges)', () => {
  const days = { today: '2026-12-06', yesterday: '2026-12-05' }
  assert.equal(scoreUrls('nhl', days).length, 2)
  assert.match(scoreUrls('mlb', days)[0], /startDate=2026-12-05&endDate=2026-12-06/)
  assert.deepEqual(scoreUrls('mls', days).map(u => u.match(/dates=([^&]+)/)?.[1]), ['20261205', '20261206'])
})

test('a league that fails keeps its last games and says why; due again on a new day or while live', async () => {
  const now = noon('2026-12-06')
  const fetchText = async (url: string) => url.includes('nhle')
    ? { ok: false, status: 503, statusText: 'Service Unavailable', text: async () => '' }
    : { ok: true, status: 200, statusText: 'OK', text: async () => JSON.stringify({ events: [] }) }
  const before = { version: 1 as const, fetchedAt: now - 1000, today: '2026-12-06', yesterday: '2026-12-05', boards: [{ league: 'nhl' as const, games: parseNhl({ games: [{ id: 1, startTimeUTC: new Date(`2026-12-05T19:00:00`).toISOString(), gameState: 'OFF', awayTeam: { abbrev: 'A', score: 1 }, homeTeam: { abbrev: 'B', score: 2 } }] }, '2026-12-05') }] }
  const day = await fetchScores(fetchText as any, ['nhl', 'nba'], now, before)
  assert.match(day.boards[0].error ?? '', /HTTP 503/)
  assert.equal(day.boards[0].games.length, 1)
  assert.equal(day.boards[1].games.length, 0)
  assert.equal(scoresDue(day, now + 60_000), false)
  assert.equal(scoresDue(day, now + 16 * 60_000), true)
  assert.equal(scoresDue(day, noon('2026-12-07')), true)
  assert.equal(localDateKey(now), '2026-12-06')
})

// 0.21.0: the CFL, from its scoreboard ticker's rounds.json (shapes as served, 2026-12-07)
const cflGame = (id: number, date: string, status: string, away: [number, string, string, number], home: [number, string, string, number], extra: Record<string, unknown> = {}) => ({
  id, date, status, awaySquad: { id: away[0], name: away[1], shortName: away[2], score: away[3] }, homeSquad: { id: home[0], name: home[1], shortName: home[2], score: home[3] },
  activePeriod: null, clock: null, winner: null, isHidden: false, ...extra,
})

test('CFL: the Grey Cup final, a quarter with its clock, halftime, a game to come, a cancelled one', () => {
  const games = parseCfl([
    { id: 1, name: '113th Grey Cup', type: 'POST', tournaments: [cflGame(13, '2026-11-15T23:49:00+00:00', 'complete', [86680, 'Montreal Alouettes', 'MTL', 30], [114347, 'Edmonton Elks', 'EDM', 37], { winner: 114347 })] },
    { id: 2, name: 'Week 1', type: 'REG', tournaments: [
      cflGame(14, '2026-06-04T23:30:00+00:00', 'second_quarter', [86680, 'Montreal Alouettes', 'MTL', 7], [83579, 'Hamilton Tiger-Cats', 'HAM', 3], { clock: '12:41' }),
      cflGame(15, '2026-06-05T00:00:00+00:00', 'half_time', [110380, 'Winnipeg Blue Bombers', 'WPG', 10], [93775, 'BC Lions', 'BC', 14]),
      cflGame(16, '2026-06-06T23:00:00+00:00', 'scheduled', [88019, 'Ottawa RedBlacks', 'OTT', 0], [122345, 'Toronto Argonauts', 'TOR', 0]),
      cflGame(17, '2026-06-07T23:00:00+00:00', 'canceled', [106752, 'Saskatchewan Roughriders', 'SSK', 0], [112939, 'Calgary Stampeders', 'CGY', 0]),
      cflGame(18, '2026-06-08T23:00:00+00:00', 'scheduled', [106752, 'Saskatchewan Roughriders', 'SSK', 0], [112939, 'Calgary Stampeders', 'CGY', 0], { isHidden: true }),
    ] },
  ])
  assert.equal(games.length, 5)
  const [cup, live, half, ahead, off] = games
  assert.deepEqual([cup.state, cup.detail, cup.away.name, cup.away.score, cup.away.winner, cup.home.name, cup.home.winner], ['final', 'Final', 'Alouettes', 30, false, 'Elks', true])
  assert.equal(cup.away.full, 'Montreal Alouettes')
  assert.deepEqual([live.state, live.detail, live.home.name], ['live', '2nd 12:41', 'Tiger-Cats'])
  assert.deepEqual([half.state, half.detail, half.away.name, half.home.name], ['live', 'Halftime', 'Blue Bombers', 'Lions'])
  assert.deepEqual([ahead.state, ahead.away.score, ahead.home.score], ['scheduled', undefined, undefined])
  assert.deepEqual([off.state, off.detail], ['off', 'Canceled'])
  assert.equal(cup.dateKey, localDateKey(Date.parse('2026-11-15T23:49:00+00:00')))
})

test('CFL: the season file asked again only when its checksum changes or on a new day', async () => {
  const at = Date.parse('2026-11-16T12:00:00')
  const rounds = [{ tournaments: [cflGame(13, '2026-11-15T23:49:00+00:00', 'complete', [86680, 'Montreal Alouettes', 'MTL', 30], [114347, 'Edmonton Elks', 'EDM', 37], { winner: 114347 })] }]
  const asked: string[] = []
  let stamp = 'a'
  const fetchText = async (url: string) => {
    asked.push(url.endsWith('checksums.json') ? 'sums' : 'rounds')
    const body = url.endsWith('checksums.json') ? { rounds: stamp } : rounds
    return { ok: true, status: 200, statusText: '', text: async () => JSON.stringify(body) }
  }
  const first = await fetchScores(fetchText as any, ['cfl'], at)
  assert.equal(first.boards[0].games.length, 1)
  const second = await fetchScores(fetchText as any, ['cfl'], at + 60_000, first)
  assert.equal(second.boards[0].games.length, 1)
  assert.deepEqual(asked, ['sums', 'rounds', 'sums'])                        // the same checksum: kept
  stamp = 'b'
  await fetchScores(fetchText as any, ['cfl'], at + 120_000, second)
  assert.deepEqual(asked.slice(3), ['sums', 'rounds'])                       // changed: asked again
  await fetchScores(fetchText as any, ['cfl'], at + 86_400_000, second)
  assert.deepEqual(asked.slice(5), ['sums', 'rounds'])                       // a new day: asked again
})
