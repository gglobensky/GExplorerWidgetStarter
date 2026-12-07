import type { FlowBlock } from './flow.ts'
import { leagueLabel, type Game, type LeagueId, type ScoresDay } from './sports.ts'
import { localDateKey } from './daily.ts'

// 0.13.0 (Guillaume, 2026-12-06): the scores as blocks for the page flow (flow.ts): a league's heading, then its games
// in rows (as many to a row as the page's width takes), then the notes. One day at a time: the Today | Yesterday switch.

export type ScoreDayChoice = 'today' | 'yesterday'

export type ScoreBlock = FlowBlock & (
  | { kind: 'league'; league: LeagueId; label: string; count: number; stale?: string }
  | { kind: 'row'; league: LeagueId; games: Game[] }
  | { kind: 'note'; text: string; detail?: string }
)

export type ScoreSheet = {
  /** The blocks on each page, in order (`continued`: a league's heading again, on the page that carries it on). */
  pages: Array<Array<{ block: ScoreBlock; continued?: boolean }>>
  dropped: number
}

const GAME_WIDTH = 150
const GAME_GAP = 14

/** How many games a row holds at a width (the same sums as the CSS: 150 px games, 14 px apart). */
export function gamesPerRow(width: number): number {
  return Math.max(1, Math.floor((width + GAME_GAP) / (GAME_WIDTH + GAME_GAP)))
}

/**
 * The day the scores open on when the reader hasn't chosen one today: today once a game has started or from noon,
 * yesterday's results in the morning (today's games are all still to come), and whichever day has games.
 */
export function autoDay(day: ScoresDay | undefined, leagues: readonly LeagueId[], now: number): ScoreDayChoice {
  if (!day) return 'today'
  const games = day.boards.filter(b => leagues.includes(b.league)).flatMap(b => b.games)
  const today = games.filter(g => g.dateKey === day.today)
  const yesterday = games.filter(g => g.dateKey === day.yesterday)
  if (!today.length) return yesterday.length ? 'yesterday' : 'today'
  if (!yesterday.length) return 'today'
  if (today.some(g => g.state === 'live' || g.state === 'final')) return 'today'
  return new Date(now).getHours() >= 12 ? 'today' : 'yesterday'
}

/** The reader's choice holds for the day it was made; after that the scores open on autoDay again. */
export function chosenDay(saved: { date: string; day: ScoreDayChoice } | undefined, day: ScoresDay | undefined, leagues: readonly LeagueId[], now: number): ScoreDayChoice {
  if (saved && saved.date === localDateKey(now)) return saved.day
  return autoDay(day, leagues, now)
}

export function scoreBlocks(day: ScoresDay | undefined, leagues: readonly LeagueId[], which: ScoreDayChoice, perRow: number): ScoreBlock[] {
  if (!day) return []
  const dateKey = which === 'today' ? day.today : day.yesterday
  const blocks: ScoreBlock[] = []
  const quiet: string[] = []
  for (const board of day.boards) {
    if (!leagues.includes(board.league)) continue
    const games = board.games.filter(g => g.dateKey === dateKey)
    if (!games.length) {
      if (board.error && !board.games.length) blocks.push({ key: `note:${board.league}`, kind: 'note', text: `${leagueLabel(board.league)}: no scores this time.`, detail: board.error })
      else quiet.push(leagueLabel(board.league))
      continue
    }
    blocks.push({ key: `league:${board.league}`, group: board.league, header: true, kind: 'league', league: board.league, label: leagueLabel(board.league), count: games.length, ...(board.error ? { stale: board.error } : {}) })
    for (let i = 0; i < games.length; i += perRow) {
      blocks.push({ key: `row:${board.league}:${i / perRow}`, group: board.league, kind: 'row', league: board.league, games: games.slice(i, i + perRow) })
    }
  }
  // The notes go after the games (a failed league first, then the quiet ones)
  const notes = blocks.filter(b => b.kind === 'note')
  const rest = blocks.filter(b => b.kind !== 'note')
  if (quiet.length) notes.push({ key: 'note:quiet', kind: 'note', text: `No games ${which === 'today' ? 'today' : 'yesterday'}: ${quiet.join(', ')}.` })
  return [...rest, ...notes]
}
