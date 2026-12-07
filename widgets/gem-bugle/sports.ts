import type { NetworkTextFetch } from './feeds'
import { list, readJson, record } from './desks/desk.ts'
import { localDateKey } from './daily.ts'

// 0.12.0 (Guillaume, 2026-12-06): the sports page's scores: yesterday's results and today's games, NHL and MLB first
// (the leagues' own public APIs), then the NFL, the NBA and MLS (ESPN's public scoreboard). No key, no sign-in. The CFL
// has no open scoreboard (its API hands out keys, slowly); see the change doc.

export type LeagueId = 'nhl' | 'mlb' | 'nfl' | 'nba' | 'mls' | 'cfl'
export const LEAGUES: ReadonlyArray<{ id: LeagueId; label: string; setting: string }> = [
  { id: 'nhl', label: 'NHL', setting: 'scoresNhl' },
  { id: 'mlb', label: 'MLB', setting: 'scoresMlb' },
  { id: 'nfl', label: 'NFL', setting: 'scoresNfl' },
  { id: 'nba', label: 'NBA', setting: 'scoresNba' },
  { id: 'mls', label: 'MLS', setting: 'scoresMls' },
  // 0.21.0 (2026-12-07): the CFL, from its own scoreboard ticker's data (cflscoreboard.cfl.ca: no key)
  { id: 'cfl', label: 'CFL', setting: 'scoresCfl' },
]

export type GameState = 'scheduled' | 'live' | 'final' | 'off'
export type Side = { name: string; short: string; full: string; score?: number; winner?: boolean }
export type Game = {
  id: string
  league: LeagueId
  /** The local day it's played (its start, in the reader's time zone). */
  dateKey: string
  startsAt?: number
  state: GameState
  /** "Final/OT", "3rd 12:41", "Postponed"… (a scheduled game shows its start time instead). */
  detail: string
  away: Side
  home: Side
  url?: string
}
export type Board = {
  league: LeagueId; games: Game[]; error?: string; fetchedAt?: number
  /** 0.21.0, the CFL: its data's checksum, and its season's games near today (asked again only when it changed) */
  stamp?: string; seasonFor?: string; season?: Game[]
}
export type ScoresDay = { version: 1; fetchedAt: number; today: string; yesterday: string; boards: Board[] }
export type Days = { today: string; yesterday: string }

export function scoreDays(now = Date.now()): Days {
  const d = new Date(now)
  return { today: localDateKey(now), yesterday: localDateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, 12).getTime()) }
}

const num = (value: unknown): number | undefined => {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value
  return typeof n === 'number' && Number.isFinite(n) ? n : undefined
}
const str = (value: unknown): string => typeof value === 'string' ? value : typeof record(value).default === 'string' ? record(value).default : ''
const time = (value: unknown): number | undefined => {
  if (typeof value !== 'string') return undefined
  const t = Date.parse(value)
  return Number.isFinite(t) ? t : undefined
}
const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`

/** Winner marks for a finished game when the source doesn't say (the higher score). */
function settle(game: Game): Game {
  if (game.state !== 'final' || game.away.winner !== undefined || game.home.winner !== undefined) return game
  const a = game.away.score, h = game.home.score
  if (a === undefined || h === undefined || a === h) return game
  return { ...game, away: { ...game.away, winner: a > h }, home: { ...game.home, winner: h > a } }
}

// --- NHL: api-web.nhle.com/v1/score/{date} ---------------------------------------------------------------------

function nhlSide(value: unknown): Side {
  const t = record(value)
  const name = str(t.commonName) || str(t.name) || str(t.abbrev)
  const place = str(t.placeName) || str(t.placeNameWithPreposition)
  return { name, short: str(t.abbrev) || name.slice(0, 3).toUpperCase(), full: [place, name].filter(Boolean).join(' '), score: num(t.score) }
}

export function parseNhl(json: unknown, requested: string): Game[] {
  return list(record(json).games).map((value): Game | null => {
    const g = record(value)
    const id = num(g.id)
    if (id === undefined) return null
    const startsAt = time(g.startTimeUTC)
    const state0 = String(g.gameState ?? '')
    const schedule = String(g.gameScheduleState ?? 'OK')
    const pd = record(g.periodDescriptor)
    const clock = record(g.clock)
    const last = String(record(g.gameOutcome).lastPeriodType ?? pd.periodType ?? '')
    let state: GameState = 'scheduled'
    let detail = ''
    if (schedule === 'PPD') { state = 'off'; detail = 'Postponed' }
    else if (schedule === 'CNCL') { state = 'off'; detail = 'Cancelled' }
    else if (state0 === 'FINAL' || state0 === 'OFF') { state = 'final'; detail = last === 'OT' ? 'Final/OT' : last === 'SO' ? 'Final/SO' : 'Final' }
    else if (state0 === 'LIVE' || state0 === 'CRIT') {
      state = 'live'
      const n = num(pd.number) ?? num(g.period) ?? 1
      const period = pd.periodType === 'OT' ? (n > 4 ? `${n - 3}OT` : 'OT') : pd.periodType === 'SO' ? 'SO' : ordinal(n)
      detail = clock.inIntermission ? `End of ${period}` : `${period} ${typeof clock.timeRemaining === 'string' ? clock.timeRemaining : ''}`.trim()
    }
    const link = typeof g.gameCenterLink === 'string' && g.gameCenterLink.startsWith('/') ? `https://www.nhl.com${g.gameCenterLink}` : `https://www.nhl.com/gamecenter/${id}`
    return settle({
      id: `nhl:${id}`, league: 'nhl', dateKey: startsAt ? localDateKey(startsAt) : (typeof g.gameDate === 'string' ? g.gameDate : requested),
      ...(startsAt ? { startsAt } : {}), state, detail, away: nhlSide(g.awayTeam), home: nhlSide(g.homeTeam), url: link,
    })
  }).filter((g): g is Game => !!g)
}

// --- MLB: statsapi.mlb.com/api/v1/schedule ------------------------------------------------------------------------

function mlbSide(value: unknown): Side {
  const side = record(value)
  const t = record(side.team)
  const full = str(t.name)
  const name = str(t.teamName) || str(t.clubName) || full
  return {
    name, full: full || name, short: str(t.abbreviation) || name.slice(0, 3).toUpperCase(), score: num(side.score),
    ...(typeof side.isWinner === 'boolean' ? { winner: side.isWinner } : {}),
  }
}

export function parseMlb(json: unknown): Game[] {
  return list(record(json).dates).flatMap(d => list(record(d).games)).map((value): Game | null => {
    const g = record(value)
    const id = num(g.gamePk)
    if (id === undefined) return null
    const startsAt = time(g.gameDate)
    const status = record(g.status)
    const abstract = String(status.abstractGameState ?? '')
    const detailed = String(status.detailedState ?? '')
    const line = record(g.linescore)
    const inning = num(line.currentInning)
    let state: GameState = 'scheduled'
    let detail = ''
    if (/postponed|cancel|suspended/i.test(detailed)) { state = 'off'; detail = detailed }
    else if (abstract === 'Final') { state = 'final'; detail = inning && inning > (num(line.scheduledInnings) ?? 9) ? `Final/${inning}` : 'Final' }
    else if (abstract === 'Live') { state = 'live'; detail = inning ? `${String(line.inningHalf ?? '')} ${ordinal(inning)}`.trim() : detailed || 'In progress' }
    else if (/delayed/i.test(detailed)) detail = detailed
    return settle({
      id: `mlb:${id}`, league: 'mlb', dateKey: startsAt ? localDateKey(startsAt) : String(g.officialDate ?? ''),
      ...(startsAt ? { startsAt } : {}), state, detail, away: mlbSide(record(g.teams).away), home: mlbSide(record(g.teams).home),
      url: `https://www.mlb.com/gameday/${id}`,
    })
  }).filter((g): g is Game => !!g && !!g.dateKey)
}

// --- NFL, NBA, MLS: site.api.espn.com/apis/site/v2/sports/{sport}/{league}/scoreboard ----------------------------

function espnSide(value: unknown): Side {
  const c = record(value)
  const t = record(c.team)
  const full = str(t.displayName) || str(t.name)
  const name = str(t.shortDisplayName) || str(t.name) || full
  return {
    name, full: full || name, short: str(t.abbreviation) || name.slice(0, 3).toUpperCase(), score: num(c.score),
    ...(typeof c.winner === 'boolean' ? { winner: c.winner } : {}),
  }
}

export function parseEspn(json: unknown, league: LeagueId): Game[] {
  return list(record(json).events).map((value): Game | null => {
    const e = record(value)
    const competition = record(list(e.competitions)[0])
    const sides = list(competition.competitors).map(record)
    const away = sides.find(s => s.homeAway === 'away') ?? sides[1]
    const home = sides.find(s => s.homeAway === 'home') ?? sides[0]
    if (!e.id || !away || !home) return null
    const startsAt = time(e.date) ?? time(competition.date)
    const type = record(record(competition.status ?? e.status).type)
    const name = String(type.name ?? '')
    const short = String(type.shortDetail ?? type.detail ?? type.description ?? '')
    let state: GameState = 'scheduled'
    let detail = ''
    if (/POSTPONED|CANCELED|CANCELLED|SUSPENDED|FORFEIT/.test(name)) { state = 'off'; detail = String(type.description ?? short) }
    else if (type.state === 'post' || type.completed === true) { state = 'final'; detail = short || 'Final' }
    else if (type.state === 'in') { state = 'live'; detail = short }
    const links = list(e.links).map(record)
    const link = links.find(l => list(l.rel).includes('summary')) ?? links.find(l => list(l.rel).includes('desktop')) ?? links[0]
    const href = typeof link?.href === 'string' && /^https:\/\//.test(link.href) ? link.href : undefined
    const hideScores = state === 'scheduled'
    const a = espnSide(away), h = espnSide(home)
    return settle({
      id: `${league}:${String(e.id)}`, league, dateKey: startsAt ? localDateKey(startsAt) : '',
      ...(startsAt ? { startsAt } : {}), state, detail,
      away: hideScores ? { ...a, score: undefined } : a, home: hideScores ? { ...h, score: undefined } : h,
      ...(href ? { url: href } : {}),
    })
  }).filter((g): g is Game => !!g && !!g.dateKey)
}

// --- CFL: cflscoreboard.cfl.ca/json/scoreboard/rounds.json -------------------------------------------------------
// 0.21.0 (2026-12-07): the CFL's own scoreboard ticker reads its season from these files (no key; its robots.txt
// disallows nothing). rounds.json is the whole season, every round and its games (about 300 KB): checksums.json (a few
// bytes) says when it changed, so most refreshes don't fetch it again (cflRounds below). Its statuses, from the
// ticker's own code: scheduled, pre_match, first_quarter … fourth_quarter, half_time, overtime, complete, canceled.

export const CFL_ROUNDS = 'https://cflscoreboard.cfl.ca/json/scoreboard/rounds.json'
export const CFL_CHECKSUMS = 'https://cflscoreboard.cfl.ca/json/scoreboard/checksums.json'

const CFL_QUARTER: Record<string, string> = { first_quarter: '1st', second_quarter: '2nd', third_quarter: '3rd', fourth_quarter: '4th', overtime: 'OT' }

function cflSide(value: unknown): Side {
  const t = record(value)
  const full = str(t.name)
  // The nickname: what follows the city ("Montreal Alouettes", "Winnipeg Blue Bombers", "BC Lions")
  const name = full.split(' ').slice(1).join(' ') || full
  return { name, full, short: str(t.shortName) || name.slice(0, 3).toUpperCase(), score: num(t.score) }
}

export function parseCfl(json: unknown): Game[] {
  return list(json).flatMap(round => list(record(round).tournaments)).map((value): Game | null => {
    const g = record(value)
    const id = num(g.id)
    if (id === undefined || g.isHidden === true) return null
    const startsAt = time(g.date)
    if (!startsAt) return null
    const status = String(g.status ?? '')
    const clock = typeof g.clock === 'string' ? g.clock.trim() : ''
    let state: GameState = 'scheduled'
    let detail = ''
    if (status === 'complete') { state = 'final'; detail = 'Final' }
    else if (status === 'canceled' || status === 'cancelled') { state = 'off'; detail = 'Canceled' }
    else if (status === 'half_time') { state = 'live'; detail = 'Halftime' }
    else if (CFL_QUARTER[status]) { state = 'live'; detail = [CFL_QUARTER[status], clock].filter(Boolean).join(' ') }
    else if (status === 'pre_match') detail = 'Pregame'
    const a = cflSide(g.awaySquad), h = cflSide(g.homeSquad)
    const winner = num(g.winner)
    const hide = state === 'scheduled'
    return settle({
      id: `cfl:${id}`, league: 'cfl', dateKey: localDateKey(startsAt), startsAt, state, detail,
      away: hide ? { ...a, score: undefined } : { ...a, ...(state === 'final' && winner !== undefined ? { winner: num(record(g.awaySquad).id) === winner } : {}) },
      home: hide ? { ...h, score: undefined } : { ...h, ...(state === 'final' && winner !== undefined ? { winner: num(record(g.homeSquad).id) === winner } : {}) },
    })
  }).filter((g): g is Game => !!g)
}

/**
 * The CFL's games: rounds.json again only when checksums.json says it changed or on a new day (the board keeps its
 * checksum and the season's games near today, `season`, so a refresh on the same day doesn't fetch it again).
 */
async function cflBoard(fetchText: NetworkTextFetch, days: Days, before?: Board): Promise<Board> {
  const sums = record(await readJson(fetchText, CFL_CHECKSUMS, WHO.cfl, { Accept: 'application/json' }))
  const stamp = typeof sums.rounds === 'string' ? sums.rounds : ''
  // The games kept are a week either side of the day they were kept for: the same day, the same checksum: still good
  const kept = stamp && before?.stamp === stamp && before.seasonFor === days.today && before.season
  const season = kept || parseCfl(await readJson(fetchText, CFL_ROUNDS, WHO.cfl, { Accept: 'application/json' }))
  return { league: 'cfl', games: orderGames(season, days), fetchedAt: Date.now(), ...(stamp ? { stamp, seasonFor: days.today, season: nearSeason(season, days) } : {}) }
}

/** The season's games kept with the board: a week either side of today (the rest isn't shown) */
function nearSeason(games: Game[], days: Days): Game[] {
  const day = 86_400_000
  const at = Date.parse(`${days.today}T12:00:00`)
  return games.filter(g => g.startsAt !== undefined && Math.abs(g.startsAt - at) <= 8 * day)
}

// --- Reading -------------------------------------------------------------------------------------------------------

const compact = (key: string) => key.replace(/-/g, '')
const ESPN_PATH: Partial<Record<LeagueId, string>> = { nfl: 'football/nfl', nba: 'basketball/nba', mls: 'soccer/usa.1' }

/** Where each league's games for the two days come from (one address for MLB, one a day for the others). */
export function scoreUrls(league: LeagueId, days: Days): string[] {
  if (league === 'nhl') return [days.yesterday, days.today].map(d => `https://api-web.nhle.com/v1/score/${d}`)
  if (league === 'cfl') return [CFL_CHECKSUMS, CFL_ROUNDS]
  if (league === 'mlb') return [`https://statsapi.mlb.com/api/v1/schedule?sportId=1&startDate=${days.yesterday}&endDate=${days.today}&hydrate=linescore,team`]
  // 0.12.1: a day per request (ESPN answers a date range with HTTP 400 now)
  return [days.yesterday, days.today].map(d => `https://site.api.espn.com/apis/site/v2/sports/${ESPN_PATH[league]}/scoreboard?dates=${compact(d)}&limit=200`)
}

const WHO: Record<LeagueId, string> = { nhl: 'The NHL', mlb: 'MLB', nfl: 'ESPN (NFL)', nba: 'ESPN (NBA)', mls: 'ESPN (MLS)', cfl: 'The CFL' }

/** Today's games first: live, then to come (by start), then over; then yesterday's (by start). */
export function orderGames(games: readonly Game[], days: Days): Game[] {
  const rank: Record<GameState, number> = { live: 0, scheduled: 1, final: 2, off: 3 }
  const seen = new Set<string>()
  return games
    .filter(g => (g.dateKey === days.today || g.dateKey === days.yesterday) && !seen.has(g.id) && (seen.add(g.id), true))
    .sort((a, b) => (a.dateKey === b.dateKey ? 0 : a.dateKey === days.today ? -1 : 1)
      || (a.dateKey === days.today ? rank[a.state] - rank[b.state] : 0)
      || (a.startsAt ?? 0) - (b.startsAt ?? 0))
}

export async function loadBoard(fetchText: NetworkTextFetch, league: LeagueId, days: Days, before?: Board): Promise<Board> {
  if (league === 'cfl') return cflBoard(fetchText, days, before)
  const games: Game[] = []
  for (const url of scoreUrls(league, days)) {
    const json = await readJson(fetchText, url, WHO[league], { Accept: 'application/json' })
    games.push(...(league === 'nhl' ? parseNhl(json, days.today) : league === 'mlb' ? parseMlb(json) : parseEspn(json, league)))
  }
  return { league, games: orderGames(games, days), fetchedAt: Date.now() }
}

const BOARD_TIME = 32_000

/**
 * Every chosen league at once. A league that fails keeps its last games (from `before`, when they're of the same two
 * days) and says why.
 */
export async function fetchScores(fetchText: NetworkTextFetch, leagues: readonly LeagueId[], now: number, before?: ScoresDay): Promise<ScoresDay> {
  const days = scoreDays(now)
  const boards = await Promise.all(leagues.map(async (league): Promise<Board> => {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      const late = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error(`${WHO[league]} took too long to answer.`)), BOARD_TIME) })
      return await Promise.race([loadBoard(fetchText, league, days, before?.boards.find(b => b.league === league)), late])
    } catch (cause) {
      const old = before?.boards.find(b => b.league === league)
      const error = (cause instanceof Error ? cause.message : 'Could not be read.').slice(0, 200)
      return { league, games: old ? orderGames(old.season ?? old.games, days) : [], error, ...(old?.fetchedAt ? { fetchedAt: old.fetchedAt } : {}), ...(old?.stamp ? { stamp: old.stamp, seasonFor: old.seasonFor, season: old.season } : {}) }
    } finally { clearTimeout(timer) }
  }))
  return { version: 1, fetchedAt: now, ...days, boards }
}

export function liveGames(day: ScoresDay | undefined): number {
  return day?.boards.reduce((n, b) => n + b.games.filter(g => g.state === 'live').length, 0) ?? 0
}

/** When the scores are worth asking again: every 2 minutes while a game is on, every 15 otherwise, and on a new day. */
export function scoresDue(day: ScoresDay | undefined, now: number): boolean {
  if (!day) return true
  if (day.today !== localDateKey(now)) return true
  const age = now - day.fetchedAt
  return age > (liveGames(day) ? 120_000 : 900_000)
}

export function leagueLabel(id: LeagueId): string {
  return LEAGUES.find(l => l.id === id)?.label ?? id.toUpperCase()
}

const DOCUMENT = 'scores-v1'

export async function loadScores(read?: <T = any>(name: string) => Promise<T | null>): Promise<ScoresDay | undefined> {
  try {
    const saved = await read?.<ScoresDay>(DOCUMENT)
    if (!saved || saved.version !== 1 || !Array.isArray(saved.boards)) return undefined
    return saved
  } catch { return undefined }
}

export async function saveScores(day: ScoresDay, write?: (name: string, data: any) => Promise<void>): Promise<void> {
  await write?.(DOCUMENT, day)
}
