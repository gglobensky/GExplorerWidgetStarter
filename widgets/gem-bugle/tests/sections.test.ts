import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sectionGroups, sectionPages } from '../sections.ts'
import type { Story } from '../importance.ts'
import type { BugleItem, BugleSection } from '../model.ts'

const item = (n: number, section: BugleSection): BugleItem => ({ id: `${n}`, title: `T${n}`, url: `https://e.com/${n}`, publishedAt: n, categories: [], sourceId: 's', sourceTitle: 'S', section, display: 'summary' })
const story = (n: number, section: BugleSection): Story => ({ id: `${n}`, lead: item(n, section), items: [item(n, section)], outlets: ['S'], score: 10 - n, section })

test('desks in the paper’s order, empty ones left out, good news last, two a page', () => {
  const groups = sectionGroups([story(1, 'sports'), story(2, 'world'), story(3, 'world')], [item(4, 'brightside'), item(5, 'brightside')])
  assert.deepEqual(groups.map(g => g.section), ['world', 'sports', 'brightside'])
  assert.deepEqual(groups[2].stories.map(s => s.lead.id), ['5', '4'])
  assert.deepEqual(sectionPages(groups).map(p => p.length), [2, 1])
})
