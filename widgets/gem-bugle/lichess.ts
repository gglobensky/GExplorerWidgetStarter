// widgets/gem-bugle/lichess.ts
//
// NEW (0.23.0, 2026-12-07; claude/gem-bugle-features-design.md E2, Guillaume: the Bugle keeps CORRESPONDENCE, live
// games belong to a dedicated chess widget, which would one day PROVIDE Lichess to the Bugle and hold the one sign-in):
// the reader's correspondence games on Lichess, as a column. Through GEM Shell's sign-in (entry.ts signIns.lichess,
// scope board:play): the token is named in the requests ({ secret: 'lichess' }), never seen.
//
//   GET  /api/account/playing                     the ongoing games (the position, whose move, the time left)
//   POST /api/board/game/{gameId}/move/{uci}      the reader's move (the Board API: correspondence is allowed)
//
// Only correspondence games of standard chess are shown: rapid and classical ones are live (the chess widget's), and
// the Bugle's board knows standard chess only. Lichess's fair play: no engine help in a game played through its Board
// API, so the Bugle's own engine (its opponent) never touches these games.
//
// Plain functions, no Vue and no SDK: tested in Node, and ready to move into a shared chess library with the board.
import { Chess } from 'chess.js'
import type { Side } from './chess-play'

export const LICHESS = 'lichess'
export const LICHESS_DOCUMENT = 'lichess-v1'
/** Asked again after this long (with the edition), or every 3 minutes while the chess page is open */
export const LICHESS_STALE_MS = 30 * 60_000
export const LICHESS_OPEN_MS = 3 * 60_000

export type LichessGame = {
  id: string
  /** The reader's color in it */
  color: Side
  fen: string
  last?: { from: string; to: string }
  myTurn: boolean
  /** Seconds left for the side to move (Lichess's own count), when it says */
  secondsLeft?: number
  opponent: string
  rating?: number
  rated: boolean
  /** lichess.org's page for it, from the reader's side */
  url: string
}

export type LichessDoc = { version: 1; fetchedAt: number; account?: string; games: LichessGame[] }

/** The ask's headers: Lichess's JSON, the reader's token (GEM Shell fills it in, for lichess.org only) */
export const AUTH = { Accept: 'application/json', Authorization: { secret: LICHESS, format: 'Bearer {}' } } as const

const rec = (v: unknown): Record<string, any> => (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, any> : {})
const str = (v: unknown) => (typeof v === 'string' ? v : '')

/** /api/account/playing's `nowPlaying`: the correspondence games of standard chess, the reader's move first */
export function parsePlaying(json: unknown): LichessGame[] {
  const list = Array.isArray(rec(json).nowPlaying) ? rec(json).nowPlaying as unknown[] : []
  const games = list.map((v): LichessGame | null => {
    const g = rec(v)
    const id = str(g.gameId)
    const fen = str(g.fen)
    if (!/^[A-Za-z0-9]{8}$/.test(id) || !fen) return null
    if (str(g.speed) !== 'correspondence' || (str(rec(g.variant).key) || 'standard') !== 'standard') return null
    const color: Side = g.color === 'black' ? 'b' : 'w'
    // Lichess's `fen` is the placement only on some answers: the side to move and the rest added
    const full = fen.split(' ').length >= 4 ? fen : `${fen} ${g.isMyTurn ? color : color === 'w' ? 'b' : 'w'} - - 0 1`
    const lm = str(g.lastMove)
    const o = rec(g.opponent)
    const secondsLeft = typeof g.secondsLeft === 'number' && Number.isFinite(g.secondsLeft) ? g.secondsLeft : undefined
    return {
      id, color, fen: full,
      ...(/^[a-h][1-8][a-h][1-8]/.test(lm) ? { last: { from: lm.slice(0, 2), to: lm.slice(2, 4) } } : {}),
      myTurn: g.isMyTurn === true,
      ...(secondsLeft !== undefined ? { secondsLeft } : {}),
      opponent: str(o.username) || (o.ai ? `Stockfish level ${o.ai}` : 'Anonymous'),
      ...(typeof o.rating === 'number' ? { rating: o.rating } : {}),
      rated: g.rated === true,
      url: `https://lichess.org/${id}${color === 'b' ? '/black' : ''}`,
    }
  }).filter((g): g is LichessGame => !!g)
  // The reader's move first, the closest to running out first
  return games.sort((a, b) => Number(b.myTurn) - Number(a.myTurn) || (a.secondsLeft ?? Infinity) - (b.secondsLeft ?? Infinity))
}

type Fetch = (url: string, options?: { method?: string; headers?: Record<string, unknown> }) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>

export class LichessSignedOut extends Error {}

/** The reader's games now. Throws LichessSignedOut on 401 (the sign-in revoked or expired), else an Error saying why. */
export async function fetchGames(fetch: Fetch, now = Date.now()): Promise<LichessDoc> {
  const r = await fetch('https://lichess.org/api/account/playing?nb=50', { headers: AUTH })
  if (r.status === 401) throw new LichessSignedOut('Lichess no longer accepts this sign-in: sign in again.')
  if (r.status === 429) throw new Error('Lichess asks to wait a minute.')
  if (!r.ok) throw new Error(`Lichess answered ${r.status}.`)
  return { version: 1, fetchedAt: now, games: parsePlaying(JSON.parse(await r.text())) }
}

/** The reader's move (UCI) in a game. Null when Lichess took it, else why not. */
export async function sendMove(fetch: Fetch, gameId: string, uci: string): Promise<string | null> {
  if (!/^[A-Za-z0-9]{8}$/.test(gameId) || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) return 'Not a move.'
  const r = await fetch(`https://lichess.org/api/board/game/${gameId}/move/${uci}`, { method: 'POST', headers: AUTH })
  if (r.ok) return null
  if (r.status === 401) return 'Lichess no longer accepts this sign-in: sign in again.'
  let said = ''
  try { said = str(rec(JSON.parse(await r.text())).error) } catch { /* not JSON */ }
  return said ? `Lichess: ${said}` : `Lichess refused the move (${r.status}).`
}

/**
 * A game's exact position (with its castling and en passant rights: the list's position may be the placement only),
 * from Lichess's export of it (its moves in SAN, replayed), and its last move. Null when it can't be read.
 */
export async function loadPosition(fetch: Fetch, gameId: string): Promise<{ fen: string; last?: { from: string; to: string } } | null> {
  if (!/^[A-Za-z0-9]{8}$/.test(gameId)) return null
  const r = await fetch(`https://lichess.org/game/export/${gameId}?moves=true&clocks=false&evals=false&opening=false`, { headers: AUTH })
  if (!r.ok) return null
  const g = rec(JSON.parse(await r.text()))
  try {
    const board = str(g.initialFen) ? new Chess(str(g.initialFen)) : new Chess()
    let last: { from: string; to: string } | undefined
    for (const san of str(g.moves).split(' ').filter(Boolean)) {
      const m = board.move(san)
      last = { from: m.from, to: m.to }
    }
    return { fen: board.fen(), ...(last ? { last } : {}) }
  } catch {
    return null
  }
}

/** "2 days to move", "5 hours to move", "40 minutes to move" */
export function timeLeft(seconds: number | undefined): string {
  if (seconds === undefined) return ''
  const h = seconds / 3600
  if (h >= 48) return `${Math.floor(h / 24)} days to move`
  if (h >= 2) return `${Math.floor(h)} hours to move`
  return `${Math.max(1, Math.floor(seconds / 60))} minutes to move`
}

/** The front page's line: "Your move in 2 Lichess games"; none when it isn't the reader's move anywhere */
export function yourMoveLine(doc: LichessDoc | undefined): string | null {
  const n = doc?.games.filter(g => g.myTurn).length ?? 0
  return n ? `Your move in ${n === 1 ? 'a Lichess game' : `${n} Lichess games`}` : null
}

export function lichessDue(doc: LichessDoc | undefined, chessOpen: boolean, now = Date.now()): boolean {
  return !doc || now - doc.fetchedAt > (chessOpen ? LICHESS_OPEN_MS : LICHESS_STALE_MS)
}

export function readDoc(v: unknown): LichessDoc | undefined {
  const d = rec(v)
  if (d.version !== 1 || typeof d.fetchedAt !== 'number' || !Array.isArray(d.games)) return undefined
  return { version: 1, fetchedAt: d.fetchedAt, games: d.games.filter((g: unknown) => typeof rec(g).id === 'string' && typeof rec(g).fen === 'string') as LichessGame[] }
}
