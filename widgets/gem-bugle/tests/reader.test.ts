import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { declared, siteDomain, WEB_DOMAINS } from '../reader.ts'

test('a page’s site', () => {
  assert.equal(siteDomain('https://www.nytimes.com/2026/12/05/us/x.html'), 'nytimes.com')
  assert.equal(siteDomain('https://news.bbc.co.uk/a'), 'bbc.co.uk')
  assert.equal(siteDomain('https://en.wikipedia.org/wiki/Ico'), 'wikipedia.org')
  assert.equal(siteDomain('https://192.168.0.1/x'), undefined)
  assert.equal(siteDomain('https://localhost/x'), undefined)
  assert.ok(declared('en.wikipedia.org'))
  assert.ok(!declared('example.com'))
})

test('entry.ts declares the reader’s domains', () => {
  const entry = readFileSync(new URL('../entry.ts', import.meta.url), 'utf8')
  for (const d of WEB_DOMAINS) assert.ok(entry.includes(`'${d}'`), d)
})
