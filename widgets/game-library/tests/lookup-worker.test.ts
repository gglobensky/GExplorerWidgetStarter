import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyDetailsPatch, diffDetails, mergePatches, patchSize, saveDetailsPatch, type DetailsDoc } from '../online/details.ts'

const doc = (games: DetailsDoc['games'], sgdbKey?: boolean): DetailsDoc => ({ version: 1, games, ...(sgdbKey === undefined ? {} : { sgdbKey }) })

test('a patch is only what changed: games added, changed, taken out, and the SteamGridDB flag', () => {
  const before = doc({ 'game:a': { synopsis: 'A' }, 'game:b': { synopsis: 'B' }, 'game:c': { synopsis: 'C' } }, true)
  const after = doc({ 'game:a': { synopsis: 'A' }, 'game:b': { synopsis: 'B2' }, 'game:d': { synopsis: 'D' } }, false)
  const p = diffDetails(before, after)
  assert.deepEqual(p, { games: { 'game:b': { synopsis: 'B2' }, 'game:d': { synopsis: 'D' }, 'game:c': null }, sgdbKey: false })
  assert.equal(patchSize(p), 4)
  assert.equal(patchSize(diffDetails(after, after)), 0)
})

test('two writers never undo each other: each patch merges into what is saved', async () => {
  let saved: unknown = doc({ 'game:a': { synopsis: 'A' } })
  const port = { configRead: async () => JSON.parse(JSON.stringify(saved)), configWrite: async (_n: string, d: unknown) => { saved = JSON.parse(JSON.stringify(d)) } }
  // the worker found b; the Game Shop took a out (a link made) meanwhile
  await saveDetailsPatch(port, { games: { 'game:b': { synopsis: 'B' } } })
  await saveDetailsPatch(port, { games: { 'game:a': null } })
  assert.deepEqual((saved as DetailsDoc).games, { 'game:b': { synopsis: 'B' } })
  assert.deepEqual(mergePatches({ games: { 'game:x': null }, sgdbKey: true }, { games: { 'game:x': { year: 2001 } } }), { games: { 'game:x': { year: 2001 } }, sgdbKey: true })
  assert.deepEqual(applyDetailsPatch(doc({}), { games: { 'game:z': { year: 1999 } }, sgdbKey: true }), doc({ 'game:z': { year: 1999 } }, true))
})
