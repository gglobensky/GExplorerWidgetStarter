import { test } from 'node:test'
import assert from 'node:assert/strict'
import { turnOfRotate } from '../fly.ts'

test('the shelf angle is the box\'s turn about y, as computed', () => {
  assert.equal(turnOfRotate('y 14deg'), 14)
  assert.equal(turnOfRotate('0 1 0 -20.5deg'), -20.5)
  assert.equal(turnOfRotate('none'), 0)
  assert.equal(turnOfRotate('12deg'), 0)      // in its plane: not a shelf angle
  assert.equal(turnOfRotate('x 10deg'), 0)
})
