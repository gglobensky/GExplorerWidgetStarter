import { nextTick, onBeforeUnmount, onMounted, ref, watch, type Ref, type WatchStopHandle } from 'vue'
import { observeSize } from 'gexplorer/widgets'
import { boxGap, measureBlocks, packFlow, type FlowBlock } from './flow'

// 0.14.0 (Guillaume, 2026-12-06): the page flow's Vue half: a hidden copy of a page draws every block in `area`; this
// measures them and hands back the pages (columns). Shared by the scores, the section pages and the clippings. Like
// flow.ts it knows nothing of the Bugle, so the two can move into GEM Shell's SDK together.
//
// It never loops (0.13.1's lesson): the same blocks measured to the same pages aren't sent again, and more than 20
// sheets in 2 seconds stops it until the blocks themselves change, with a console warning.

export type FlowSheet<B extends FlowBlock> = {
  pages: Array<Array<{ block: B; continued?: boolean }>>
  dropped: number
}

export function useFlowSheet<B extends FlowBlock>(options: {
  area: Ref<HTMLElement | null>
  blocks: () => B[]
  enabled: () => boolean
  maxPages: number
  /** what else the pages depend on (a row's width…): a change sends the sheet even when the blocks are the same */
  shape?: () => string
  onSheet: (sheet: FlowSheet<B>) => void
  name: string
}): { size: Ref<{ width: number; height: number }> } {
  const size = ref({ width: 0, height: 0 })
  observeSize(options.area, box => {
    if (!options.enabled()) return
    const width = Math.round(box.width), height = Math.round(box.height)
    if (width !== size.value.width || height !== size.value.height) size.value = { width, height }
  })

  let lastBlocks: B[] | null = null
  let lastShape = ''
  let recent: number[] = []
  let halted: B[] | null = null
  let gone = false

  async function measure(): Promise<void> {
    await nextTick()
    const el = options.area.value
    if (gone || !options.enabled() || !el || size.value.height <= 0) return
    const blocks = options.blocks()
    if (halted === blocks) return
    const byKey = new Map(blocks.map(b => [b.key, b]))
    const result = packFlow(blocks, measureBlocks(el), el.clientHeight, boxGap(el), options.maxPages)
    const shape = `${options.shape?.() ?? ''}|${result.dropped}|${result.pages.map(p => p.map(s => s.key + (s.continued ? '+' : '')).join(',')).join('/')}`
    if (blocks === lastBlocks && shape === lastShape) return
    const now = Date.now()
    recent = [...recent.filter(t => now - t < 2000), now]
    if (recent.length > 20) {
      halted = blocks
      console.warn(`[gem-bugle] the ${options.name} layout kept changing: stopped measuring until its content changes`)
      return
    }
    lastBlocks = blocks
    lastShape = shape
    options.onSheet({
      pages: result.pages.map(page => page.map(slot => ({ block: byKey.get(slot.key)!, ...(slot.continued ? { continued: true } : {}) })).filter(s => s.block)),
      dropped: result.dropped,
    })
  }

  // Watched from the mount: the blocks may be computed after this is called (from the size it returns)
  let stop: WatchStopHandle | undefined
  onMounted(() => {
    stop = watch([options.blocks, () => size.value.height, () => size.value.width], () => void measure(), { immediate: true })
    // Text set in a font that arrives late measures taller: once the fonts are in, again
    void document.fonts?.ready.then(() => { lastShape = ''; void measure() })
  })
  onBeforeUnmount(() => { gone = true; stop?.() })
  return { size }
}

/** A sheet's columns two to a page (wide) or one (narrow). */
export function columnsToPages<T>(columns: T[], perPage: number): T[][] {
  const pages: T[][] = []
  for (let i = 0; i < columns.length; i += perPage) pages.push(columns.slice(i, i + perPage))
  return pages
}
