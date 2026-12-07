// 0.13.0 (Guillaume, 2026-12-06): laying content out over as many pages as it needs. A list of blocks (a heading, a row
// of scores, a note) is drawn once, hidden, on a page the same size as the real ones; each block's height is read, and
// the blocks are packed onto pages in order. Nothing here knows the Bugle: a block is a key and a few rules, so this
// can move into GEM Shell's SDK when a second widget needs paged layout.
//
//   - A block with `group` belongs to a run (a league); the run's `header` block is never left alone at a page's foot
//     (it goes with the block after it), and a page that carries a run on opens with the header again, `continued`.
//   - `keepWithNext` holds any block to the one after it.
//   - A block taller than a page gets a page of its own (and is cut by it): nothing is ever lost between pages.
//   - Past `maxPages`, the remaining blocks are left out and counted (`dropped`).

export type FlowBlock = {
  key: string
  /** The run it belongs to (a league): a continued page opens with this run's header again. */
  group?: string
  /** This block is its group's header (repeated on continued pages, never last on a page). */
  header?: boolean
  keepWithNext?: boolean
}

export type FlowSlot = { key: string; continued?: boolean }
export type FlowResult = { pages: FlowSlot[][]; dropped: number }

/**
 * Packs measured blocks onto pages.
 * @param heights each block's height in px, by key (a missing one counts as 0)
 * @param room the height a page gives the blocks
 * @param gap the space between two blocks on a page
 */
export function packFlow(blocks: readonly FlowBlock[], heights: Readonly<Record<string, number>>, room: number, gap = 0, maxPages = Infinity): FlowResult {
  const pages: FlowSlot[][] = []
  const h = (key: string) => Math.max(0, heights[key] ?? 0)
  const headers = new Map(blocks.filter(b => b.header && b.group).map(b => [b.group!, b]))
  let page: FlowSlot[] = []
  let used = 0
  let i = 0
  // A page just begun (perhaps with a continued header) takes the next unit whatever its height: no endless pages
  let fresh = true

  const push = (slot: FlowSlot) => {
    used += (page.length ? gap : 0) + h(slot.key)
    page.push(slot)
  }
  // The blocks that must go together from i: a header, or a keepWithNext block, takes the next one with it
  const unit = (from: number): number => {
    let to = from
    while (to < blocks.length - 1 && (blocks[to].keepWithNext || (blocks[to].header && blocks[to + 1].group === blocks[to].group))) to++
    return to
  }
  const unitHeight = (from: number, to: number, onEmpty: boolean) =>
    blocks.slice(from, to + 1).reduce((sum, b, n) => sum + h(b.key) + (n > 0 || !onEmpty ? gap : 0), 0)

  while (i < blocks.length) {
    const to = unit(i)
    const fits = used + unitHeight(i, to, page.length === 0) <= room + 0.5
    if (!fits && page.length && !fresh) {
      pages.push(page)
      if (pages.length >= maxPages) break
      page = []
      used = 0
      fresh = true
      // Carrying a run on: its header again, marked continued
      const block = blocks[i]
      const header = block.group && !block.header ? headers.get(block.group) : undefined
      if (header) push({ key: header.key, continued: true })
      continue
    }
    for (let n = i; n <= to; n++) push({ key: blocks[n].key })
    fresh = false
    i = to + 1
  }
  if (page.length && pages.length < maxPages) pages.push(page)
  const placed = new Set(pages.flat().filter(s => !s.continued).map(s => s.key))
  const dropped = blocks.filter(b => !placed.has(b.key) && !b.header).length
  return { pages: pages.length ? pages : [[]], dropped }
}

/** Reads the heights of the measured blocks in a box: each block carries `data-flow-key`. */
export function measureBlocks(box: Element): Record<string, number> {
  const heights: Record<string, number> = {}
  for (const el of Array.from(box.querySelectorAll<HTMLElement>('[data-flow-key]'))) {
    heights[el.dataset.flowKey!] = el.getBoundingClientRect().height
  }
  return heights
}

/** The gap a flex or grid box puts between its children (its `row-gap`), in px. */
export function boxGap(box: Element): number {
  const value = parseFloat(getComputedStyle(box).rowGap)
  return Number.isFinite(value) ? value : 0
}
