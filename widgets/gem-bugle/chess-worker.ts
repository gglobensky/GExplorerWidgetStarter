// 0.15.0 (Guillaume, 2026-12-06): the Bugle's chess engine off GEM Shell's page (sdk.workers(), entry.ts `compute`):
// js-chess-engine's search held the page 1-3.5 s a move at level 3; in a worker the board stays responsive, and the
// stronger levels (3 and 4) come back.
import { engineMove } from './chess-play.ts'

/** The Bugle's reply at <level> (UCI), or null when the game is over. */
export function bestMove(fen: string, level: 0 | 1 | 2 | 3 | 4): string | null {
  return engineMove(fen, level)?.uci ?? null
}
