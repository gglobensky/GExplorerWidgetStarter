import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  applyTmdbPatch, emptyTmdbStore, mergeTmdbPatches, patchOfResults, PARSER_VERSION, queueTmdbParams, readTmdbStore,
  saveTmdbPatch, TMDB_METADATA_STORE, tmdbPatchSize, type TmdbMetadataStore,
} from '../tmdb-job.ts'
import { persistedTmdbMetadata } from '../tmdb.ts'

const record = (title: string, tmdbId: number) => ({ title, tmdbId, tmdbType:'movie', year:1998, runtimeMinutes:0, rating:'', primaryGenre:'', genres:[], synopsis:'', metadataSource:'tmdb' }) as any
const item = (over: Record<string, unknown>) => ({ id:String(over.path ?? 'x'), title:'x', year:0, genres:[], previews:[], artwork:{ src:'', x:0, y:0, mode:'placeholder' }, ...over }) as any

test('an older parser\'s misses are dropped when read (asked again)', () => {
  const doc = readTmdbStore({ version:1, records:{ a:record('Antz', 1) }, misses:['b'], parser:PARSER_VERSION - 1 })
  assert.deepEqual(doc.misses, [])
  assert.equal(doc.records.a.title, 'Antz')
  assert.deepEqual(readTmdbStore(null), emptyTmdbStore())
})

test('a patch sets and takes out records, misses and fingerprints', () => {
  const before: TmdbMetadataStore = { version:1, records:{ a:record('Antz', 1), b:record('Heat', 2) }, misses:['c'], fingerprints:{ a:'1' }, parser:PARSER_VERSION }
  const after = applyTmdbPatch(before, { records:{ b:null, d:record('Big', 3) }, misses:{ c:false, e:true }, fingerprints:{ a:'2', d:'9' } })
  assert.deepEqual(Object.keys(after.records).sort(), ['a', 'd'])
  assert.deepEqual(after.misses, ['e'])
  assert.deepEqual(after.fingerprints, { a:'2', d:'9' })
  assert.equal(Object.keys(before.records).length, 2, 'the document given is left as it was')
})

test('results: matched titles get a record, unrecognized ones a miss, titles not asked nothing', () => {
  const p = patchOfResults([
    item({ path:'a', title:'Antz', tmdbId:1, metadataSource:'tmdb', tmdbMatchAttempted:true, tmdbType:'movie' }),
    item({ path:'b', title:'Unknown', tmdbMatchAttempted:true }),
    item({ path:'c', title:'Not asked' }),
  ], persistedTmdbMetadata)
  assert.deepEqual(Object.keys(p.records!), ['a'])
  assert.deepEqual(p.misses, { a:false, b:true })
})

test('two writers: neither undoes the other (the worker\'s matches, the page\'s file notes)', async () => {
  let saved: unknown = { version:1, records:{ old:record('Old', 9) }, misses:[], fingerprints:{}, parser:PARSER_VERSION }
  const port = {
    configRead: async <T>(name: string) => { assert.equal(name, TMDB_METADATA_STORE); return saved as T },
    configWrite: async (_: string, data: unknown) => { saved = JSON.parse(JSON.stringify(data)) },
  }
  await saveTmdbPatch(port, { records:{ a:record('Antz', 1) }, misses:{ a:false } })
  await saveTmdbPatch(port, { records:{ old:null }, fingerprints:{ old:'new size' } })
  const doc = saved as TmdbMetadataStore
  assert.deepEqual(Object.keys(doc.records), ['a'])
  assert.deepEqual(doc.fingerprints, { old:'new size' })
})

test('patches merge, the later winning', () => {
  const m = mergeTmdbPatches({ records:{ a:record('A', 1) }, misses:{ b:true } }, { records:{ a:null }, fingerprints:{ c:'1' } })
  assert.equal(m.records!.a, null)
  assert.equal(tmdbPatchSize(m), 3)
})

test('asked again while it runs: one more pass with both lists; "all" if either is', () => {
  const one = queueTmdbParams(null, { mode:'new', items:[item({ path:'a', title:'A1' })] })
  const two = queueTmdbParams(one, { mode:'new', items:[item({ path:'a', title:'A2' }), item({ path:'b' })] })
  assert.equal(two.mode, 'new')
  assert.deepEqual(two.items.map((i: any) => i.title), ['A2', 'x'])
  assert.equal(queueTmdbParams(two, { mode:'all', items:[] }).mode, 'all')
})
