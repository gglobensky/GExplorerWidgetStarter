import { test } from 'node:test'
import assert from 'node:assert/strict'
import { loadPosition, parsePlaying, sendMove, timeLeft, yourMoveLine, lichessDue, LICHESS_OPEN_MS } from '../lichess.ts'

const playing = { nowPlaying: [
  { gameId: 'AbCdEf12', fullId: 'AbCdEf12wxyz', color: 'white', fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR', hasMoved: true, isMyTurn: false, lastMove: 'e7e5', opponent: { id: 'bob', username: 'Bob', rating: 1720 }, perf: 'correspondence', rated: true, secondsLeft: 200000, speed: 'correspondence', variant: { key: 'standard' } },
  { gameId: 'ZyXwVu98', color: 'black', fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR', isMyTurn: true, lastMove: 'e2e4', opponent: { username: 'Ann' }, rated: false, secondsLeft: 7300, speed: 'correspondence', variant: { key: 'standard' } },
  { gameId: 'Rapid123', color: 'white', fen: '8/8/8/8/8/8/8/8', isMyTurn: true, opponent: { username: 'Cy' }, speed: 'rapid', variant: { key: 'standard' } },
  { gameId: 'Chess960', color: 'white', fen: '8/8/8/8/8/8/8/8', isMyTurn: true, opponent: { username: 'Di' }, speed: 'correspondence', variant: { key: 'chess960' } },
] }

test('the list: correspondence of standard chess only, the reader’s move first', () => {
  const games = parsePlaying(playing)
  assert.deepEqual(games.map(g => g.id), ['ZyXwVu98', 'AbCdEf12'])
  const [mine, theirs] = games
  assert.deepEqual([mine.color, mine.myTurn, mine.opponent, mine.url, mine.last], ['b', true, 'Ann', 'https://lichess.org/ZyXwVu98/black', { from: 'e2', to: 'e4' }])
  assert.equal(mine.fen.split(' ')[1], 'b')                  // the side to move added to a placement
  assert.deepEqual([theirs.rating, theirs.rated, theirs.url], [1720, true, 'https://lichess.org/AbCdEf12'])
  assert.equal(yourMoveLine({ version: 1, fetchedAt: 0, games }), 'Your move in a Lichess game')
  assert.equal(yourMoveLine({ version: 1, fetchedAt: 0, games: [mine, { ...mine, id: 'x' }] }), 'Your move in 2 Lichess games')
  assert.equal(yourMoveLine({ version: 1, fetchedAt: 0, games: [theirs] }), null)
})

test('the time left, and when to ask again', () => {
  assert.equal(timeLeft(200000), '2 days to move')
  assert.equal(timeLeft(7300), '2 hours to move')
  assert.equal(timeLeft(1500), '25 minutes to move')
  assert.equal(lichessDue({ version: 1, fetchedAt: 0, games: [] }, true, LICHESS_OPEN_MS + 1), true)
  assert.equal(lichessDue({ version: 1, fetchedAt: 0, games: [] }, false, LICHESS_OPEN_MS + 1), false)
})

test('the exact position from the export (castling kept); a move sent with the token named', async () => {
  const asked: { url: string; options: any }[] = []
  const fetch = async (url: string, options: any = {}) => {
    asked.push({ url, options })
    const body = url.includes('/game/export/') ? { id: 'ZyXwVu98', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5' } : { ok: true }
    return { ok: true, status: 200, text: async () => JSON.stringify(body) }
  }
  const p = await loadPosition(fetch, 'ZyXwVu98')
  assert.equal(p!.fen, 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4')
  assert.deepEqual(p!.last, { from: 'f8', to: 'c5' })
  assert.equal(await sendMove(fetch, 'ZyXwVu98', 'e1g1'), null)
  assert.equal(asked[1].url, 'https://lichess.org/api/board/game/ZyXwVu98/move/e1g1')
  assert.equal(asked[1].options.method, 'POST')
  assert.deepEqual(asked[1].options.headers.Authorization, { secret: 'lichess', format: 'Bearer {}' })
  assert.equal(await sendMove(fetch, 'bad', 'e2e4'), 'Not a move.')
  const refuse = async () => ({ ok: false, status: 400, text: async () => JSON.stringify({ error: 'Not your turn, or game already over' }) })
  assert.equal(await sendMove(refuse, 'ZyXwVu98', 'e2e4'), 'Lichess: Not your turn, or game already over')
})
