import type { FlowBlock } from './flow.ts'
import type { BugleItem } from './model.ts'
import type { Story } from './importance.ts'
import { storyKey } from './reader.ts'

// 0.14.0 (Guillaume, 2026-12-06): the section pages and the clippings as blocks for the page flow (flow.ts). A desk is a
// heading, its lead (picture and excerpt), two stories with an excerpt, then headlines; the desks follow each other down
// the columns (two to a wide page), a desk that runs on opening the next column with its heading again. Nothing is
// dropped any more for want of room: a busy edition takes another page.

export type Clipping = { item: BugleItem; clippedAt: number }

export type Desk = { id: string; label: string; stories?: Story[]; clips?: Clipping[] }

export type DeskBlock = FlowBlock & (
  | { kind: 'head'; desk: string; label: string }
  | { kind: 'lead'; story: Story }
  | { kind: 'brief'; story: Story }
  | { kind: 'card'; item: BugleItem }
  | { kind: 'clip'; clip: Clipping }
)

export function deskBlocks(desks: readonly Desk[]): DeskBlock[] {
  const blocks: DeskBlock[] = []
  for (const desk of desks) {
    const group = desk.id
    blocks.push({ key: `head:${group}`, group, header: true, kind: 'head', desk: group, label: desk.label })
    desk.stories?.forEach((story, i) => {
      const key = `${group}:${story.id}`
      if (i === 0) blocks.push({ key, group, kind: 'lead', story })
      else if (i < 3) blocks.push({ key, group, kind: 'brief', story })
      else blocks.push({ key, group, kind: 'card', item: story.lead })
    })
    for (const clip of desk.clips ?? []) blocks.push({ key: `${group}:${storyKey(clip.item)}`, group, kind: 'clip', clip })
  }
  return blocks
}

/** The desks a page holds, by their headings (continued ones too), for the page's name. */
export function desksOn(columns: ReadonlyArray<ReadonlyArray<{ block: DeskBlock }>>): string[] {
  const labels: string[] = []
  for (const column of columns) {
    for (const { block } of column) {
      if (block.kind === 'head' && !labels.includes(block.label)) labels.push(block.label)
    }
  }
  return labels
}

export function pageName(labels: readonly string[], fallback: string): string {
  if (!labels.length) return fallback
  if (labels.length <= 2) return labels.join(' & ')
  return `${labels.slice(0, -1).join(', ')} & ${labels[labels.length - 1]}`
}

// --- Clippings: stories kept by the reader, newest first, at most 200 --------------------------------------------------

export const CLIPPINGS_DOCUMENT = 'clippings-v1'
export const CLIPPINGS_LIMIT = 200
export type ClippingsDocument = { version: 1; clips: Clipping[] }

export function toggleClipping(clips: readonly Clipping[], item: BugleItem, now: number): Clipping[] {
  const key = storyKey(item)
  if (clips.some(c => storyKey(c.item) === key)) return clips.filter(c => storyKey(c.item) !== key)
  return [{ item, clippedAt: now }, ...clips].slice(0, CLIPPINGS_LIMIT)
}

export function readClippings(saved: unknown): Clipping[] {
  const doc = saved as Partial<ClippingsDocument> | null
  if (!doc || doc.version !== 1 || !Array.isArray(doc.clips)) return []
  return doc.clips.filter(c => c && c.item && typeof c.item.title === 'string' && typeof c.item.url === 'string' && typeof c.clippedAt === 'number')
}
