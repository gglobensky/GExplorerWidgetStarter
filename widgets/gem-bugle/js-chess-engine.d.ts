// 0.7.0: js-chess-engine (MIT, 1.0.x) ships no types: the part the Bugle uses. A move is { FROM: 'TO' }, squares in
// capitals ({ E7: 'E5' }); a board is a FEN or its JSON configuration.
declare module 'js-chess-engine' {
  type EngineMove = Record<string, string>
  const engine: {
    aiMove(board: string | object, level?: 0 | 1 | 2 | 3 | 4): EngineMove
    moves(board: string | object): Record<string, string[]>
  }
  export default engine
}
