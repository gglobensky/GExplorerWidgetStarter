import { test } from 'node:test'
import assert from 'node:assert/strict'
import { engineMove, judge, outcome, play, replay, squares, START, targets, turn } from '../chess-play.ts'

test('the board, legal targets, a move', () => {
  assert.equal(squares(START).length, 64)
  assert.deepEqual(squares(START)[0], { square: 'a8', piece: { type: 'r', color: 'b' } })
  assert.deepEqual(targets(START, 'e2').sort(), ['e3', 'e4'])
  assert.deepEqual(targets(START, 'e7'), [])
  assert.equal(play(START, 'e2', 'e5'), undefined)
  assert.equal(turn(play(START, 'e2', 'e4')!.fen), 'b')
})

test('fool’s mate, and the puzzle accepts another mate', () => {
  const { fen } = replay(START, ['f2f3', 'e7e5', 'g2g4'])
  assert.equal(judge(fen, 'd8', 'h4', 'd8h4').verdict, 'expected')
  assert.equal(outcome(play(fen, 'd8', 'h4')!.fen), 'checkmate')
  const mateIn1 = '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1'
  assert.equal(judge(mateIn1, 'a1', 'a8', 'g1h1').verdict, 'mate')
  assert.equal(judge(mateIn1, 'a1', 'a2', 'a1a8').verdict, 'wrong')
})

test('the Bugle answers', () => {
  const reply = engineMove(play(START, 'e2', 'e4')!.fen, 1)
  assert.ok(reply && reply.fen)
  assert.equal(turn(reply!.fen), 'w')
})
