import { Chess } from 'chess.js'
import * as engineModule from 'js-chess-engine'

// 0.15.0: the package is webpack's CommonJS, marked as an ES module, with no default export: Vite's bundler gives the
// exports as the default, esbuild (the worker's bundle) gives undefined. Taken either way.
const engine = ((engineModule as any).default ?? engineModule) as typeof import('js-chess-engine').default

// 0.7.0 (design batch B; decision 7): chess with chess.js (BSD-2: the rules) and js-chess-engine (MIT: the computer,
// levels 0-4). The daily puzzle accepts any winning move; the game against the Bugle is kept between sessions.

export type Side = 'w' | 'b'
export type BoardSquare = { square: string; piece?: { type: string; color: Side } }
export type Played = { fen: string; uci: string; san: string; from: string; to: string }
export type Outcome = 'checkmate' | 'stalemate' | 'draw' | undefined
/** 0.7.0: the game against the Bugle: the reader's side, its strength, the moves from the start (UCI). */
export type ChessGame = { player: Side; level: 1 | 2 | 3 | 4; moves: string[] }

function game(fen: string): Chess | undefined {
  try { return new Chess(fen) } catch { return undefined }
}

/** The 64 squares from White's side (a8 … h1), each with its piece. */
export function squares(fen: string): BoardSquare[] {
  const g = game(fen)
  if (!g) return []
  return g.board().flatMap((row, r) => row.map((cell, c) => {
    const square = `${'abcdefgh'[c]}${8 - r}`
    return cell ? { square, piece: { type: cell.type, color: cell.color as Side } } : { square }
  }))
}

export function turn(fen: string): Side {
  return (game(fen)?.turn() ?? 'w') as Side
}

/** Where the piece on `from` may go (none when it isn't the side to move's). */
export function targets(fen: string, from: string): string[] {
  const g = game(fen)
  if (!g) return []
  try { return g.moves({ square: from as never, verbose: true }).map(m => m.to) } catch { return [] }
}

/** The move played (a pawn reaching the last rank becomes a queen), or undefined when illegal. */
export function play(fen: string, from: string, to: string): Played | undefined {
  const g = game(fen)
  if (!g) return undefined
  try {
    const m = g.move({ from, to, promotion: 'q' })
    return { fen: g.fen(), uci: `${m.from}${m.to}${m.promotion ?? ''}`, san: m.san, from: m.from, to: m.to }
  } catch { return undefined }
}

/** A move in UCI (e2e4, e7e8q). */
export function playUci(fen: string, uci: string): Played | undefined {
  const g = game(fen)
  if (!g) return undefined
  try {
    const m = g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] ?? 'q' })
    return { fen: g.fen(), uci: `${m.from}${m.to}${m.promotion ?? ''}`, san: m.san, from: m.from, to: m.to }
  } catch { return undefined }
}

export function outcome(fen: string): Outcome {
  const g = game(fen)
  if (!g) return undefined
  if (g.isCheckmate()) return 'checkmate'
  if (g.isStalemate()) return 'stalemate'
  if (g.isDraw()) return 'draw'
  return undefined
}

export function inCheck(fen: string): boolean {
  return game(fen)?.inCheck() ?? false
}

/** The position after a list of UCI moves from `start` (stops at the first illegal one). */
export function replay(start: string, moves: readonly string[]): { fen: string; last?: Played } {
  let fen = start
  let last: Played | undefined
  for (const uci of moves) {
    const next = playUci(fen, uci)
    if (!next) break
    fen = next.fen
    last = next
  }
  return { fen, last }
}

/** The Bugle's move (js-chess-engine at `level`), or undefined when the game is over. Synchronous: may take a while. */
export function engineMove(fen: string, level: 0 | 1 | 2 | 3 | 4): Played | undefined {
  if (outcome(fen)) return undefined
  const move = engine.aiMove(fen, level)
  const [from, to] = Object.entries(move)[0] ?? []
  return from && to ? play(fen, from.toLowerCase(), to.toLowerCase()) : undefined
}

/** The daily puzzle's verdict on the reader's move: its expected one, another that mates, a wrong one, an illegal one. */
export function judge(fen: string, from: string, to: string, expected: string): { verdict: 'expected' | 'mate' | 'wrong' | 'illegal'; played?: Played } {
  const played = play(fen, from, to)
  if (!played) return { verdict: 'illegal' }
  if (played.uci === expected || played.uci.slice(0, 4) === expected.slice(0, 4)) return { verdict: 'expected', played }
  if (outcome(played.fen) === 'checkmate') return { verdict: 'mate', played }
  return { verdict: 'wrong', played }
}

export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
