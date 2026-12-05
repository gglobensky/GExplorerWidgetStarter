// tiles — 1.0, part 1: the watch page in tiles (moved from Widget.vue, GEM YT 0.27.0: the same code, what it needs from the rest read through d)
import { ref, computed, watch } from 'vue'
import type { CompactSaved } from '../parts/compactState'
import { readCompact } from '../parts/compactState'
import { useNowPlaying } from '../use/nowPlaying'
import { useWatchJob } from '../use/watchJob'
import { hubSteps } from '../parts/hubGrid'
import type { WatchLayout, LayoutSize } from '../core/watchLayout'
import { defaultLayoutFor, isWatchUrl } from '../core/watchLayout'
import type { WidgetSdk, GemContext, WidgetSettings } from 'gexplorer/widgets'
import type { Mode, Saved } from '../core/pages'
import type { Ref } from 'vue'

/** What Tiles needs from the rest of GEM YT (Widget.vue passes it, read when used). */
export interface TilesDeps {
  readonly gemCtx: GemContext
  readonly mode: Ref<Mode>
  readonly save: (patch: Partial<Saved>) => void
  readonly sdk: WidgetSdk | undefined
  readonly settings: WidgetSettings | undefined
  readonly snack: (text: string) => void
  readonly status: Ref<string, string>
  readonly surface: any
}

export function useTiles(d: TilesDeps) {
  // On a /watch page (Standard mode's view), YouTube's page in tiles: the video, Up next, Comments | Description (tabs),
  // and our Channel part, each tile where the copy's layout says (splitters, panels that fold: GEM Shell's gridPlace);
  // YouTube's own parts placed there by GEM Shell (S2: sdk.web() surface.regions). Any other page (home, search, a
  // channel): the whole page, as before. ▤ Tiles turns them off (kept per copy).
  const tilesOn = ref(true)
  /** 0.19.0: the bar above the video folded away (the toggle next to ⧉; only while the tiles show: else it stays) */
  const barFolded = ref(false)
  /** 0.20.0: the sidebar player's height, tab and ⤢, kept per copy */
  const compactSaved = ref<CompactSaved>(readCompact(null))
  function keepCompact(c: CompactSaved) { compactSaved.value = c; d.save({ compact: c }) }
  // What the page shows now, picture in picture, the next video (use/nowPlaying.ts)
  const { nowInfo, media, owner, watchNow, stopWatching, nowWhat, nowState, nowLine, pipOn, canPip, pipState, togglePip, nextUrl, playNext } =
    useNowPlaying({ surface: () => d.surface, snack: d.snack })

  // The video outlives GEM YT: a job holds the page (use/watchJob.ts)
  const { syncJob } = useWatchJob({ sdk: d.sdk, surface: () => d.surface, settings: () => d.settings?.values, standard: () => d.mode.value === 'standard', nowInfo, pipOn })
  /** The hub grid's columns and rows (the tiles' steps) */
  const hubGrid = hubSteps(d.sdk)
  const watchLayout = ref<WatchLayout>(defaultLayoutFor('wide', hubGrid.cols, hubGrid.rows))
  // 0.11.0: a layout per size (wide, medium, narrow: the widget's width), the ones you arranged kept per copy; a size not
  // arranged yet gets its default, and says once (per copy and size) that it can be arranged too
  const layoutSize = ref<LayoutSize>('wide')
  const layouts = ref<Partial<Record<LayoutSize, WatchLayout>>>({})
  const sizesTold = ref<string[]>([])
  function showSizeLayout() {
    watchLayout.value = layouts.value[layoutSize.value] ?? defaultLayoutFor(layoutSize.value, hubGrid.cols, hubGrid.rows)
  }
  const currentUrl = ref('')
  // 0.5.1: a watch page by its address, or by what the page itself says (its v= parameter, asked once a second): YouTube
  // moves to a video without a new page, and older GEM Shells didn't tell the widget its address then
  /** 0.16.0: GEM YT in the sidebar: the watch page as a compact player (plan-2026-11-25-gem-yt-compact.md) */
  const compactPlayer = computed(() => d.gemCtx.place === 'sidebar')
  /** 0.18.0: in the toolbar, a strip (the page plays out of view; ▣ / ☰ open a panel with the video or the list) */
  const inToolbar = computed(() => d.gemCtx.place === 'toolbar')
  const showTiles = computed(() => !inToolbar.value && tilesOn.value && d.mode.value === 'standard' && (isWatchUrl(currentUrl.value) || !!nowInfo.value.videoId))
  let regionsShown = false
  /**
   * 0.26.2: YouTube's link and button blues (light and dark): they become the theme's accent when its parts are
   * recoloured to fit the theme (GEM Shell's page recolouring; the rest of its colours follow on their own)
   */
  const YOUTUBE_ACCENTS = ['#065fd4', '#3ea6ff']
  /**
   * 0.29.0: how YouTube's page looks, as the skin GEM YT wears chooses (its `page` variant): 'themed' (the default
   * skin's) fits the theme (its scheme the theme's, its parts recoloured in the tiles); 'dark' or 'light' (the YouTube
   * skin's: dark) is YouTube in its own colours, that scheme, never recoloured
   */
  const pageLook = computed(() => { const v = d.gemCtx.variant.page; return v === 'dark' || v === 'light' ? v : 'themed' })
  const recolourTiles = () => void d.surface?.recolour?.(pageLook.value === 'themed', pageLook.value === 'themed' ? { accent: YOUTUBE_ACCENTS } : undefined)
  // The page's scheme once it's open (its address known) and whenever the skin changes it (GEM Shell does nothing when
  // the scheme is the same; a change loads the page again, a playing video going on where it was)
  watch(() => [pageLook.value, !!currentUrl.value] as const, ([look, open], before) => {
    if (!open || !d.surface) return
    d.surface.setScheme?.(look === 'themed' ? 'theme' : look)
    if (regionsShown && before && before[0] !== look) recolourTiles()
  })
  async function placeRegions(place: Record<string, { x: number; y: number; width: number; height: number }>) {
    if (!d.surface?.regions || !showTiles.value) return
    // 0.26.2: in the tiles YouTube's parts take the theme's colours; Standard mode shows YouTube as it is
    // 0.29.0: unless the skin wants YouTube's own colours (pageLook)
    if (!regionsShown && pageLook.value === 'themed') recolourTiles()
    regionsShown = true
    const r = await d.surface.regions('youtube', place)
    if (!r.ok) d.status.value = `Tiles: ${r.error ?? r.reason}`
  }
  // Leaving the watch page (or ▤ Tiles off): the whole page again, in its own colours
  watch(showTiles, on => {
    if (!on && regionsShown && d.surface?.regions) { regionsShown = false; void d.surface.regions('youtube', null); void d.surface.recolour?.(false) }
  })
  // What's playing is watched while tiles are on in Standard mode (on any page: it says when a video page comes)
  watch(() => tilesOn.value && d.mode.value === 'standard', on => { if (on) void watchNow(); else stopWatching() })
  const barHidden = computed(() => barFolded.value && d.mode.value === 'standard' && showTiles.value)
  function toggleBar() { barFolded.value = !barFolded.value; d.save({ barFolded: barFolded.value }) }
  function toggleTiles() {
    if (!d.surface?.regions) { d.status.value = 'This GEM Shell can’t show YouTube in tiles yet (it needs page regions).'; return }
    tilesOn.value = !tilesOn.value
    d.status.value = ''
    d.save({ tiles: tilesOn.value })
  }
  function setWatchLayout(l: WatchLayout) {
    watchLayout.value = l
    layouts.value = { ...layouts.value, [layoutSize.value]: l }
    // wide also as before (an older GEM YT reads that one)
    d.save({ watchLayouts: { ...layouts.value }, ...(layoutSize.value === 'wide' ? { watchLayout: l } : {}) })
  }
  const SIZE_WORDS: Record<LayoutSize, string> = { wide: 'wide', medium: 'medium-sized', narrow: 'narrow' }
  watch(() => [layoutSize.value, showTiles.value] as const, ([size, on]) => {
    if (!on || compactPlayer.value || inToolbar.value || size === 'wide' || layouts.value[size] || sizesTold.value.includes(size)) return   // 0.16.0: not the compact player's
    sizesTold.value = [...sizesTold.value, size]
    d.save({ sizesTold: sizesTold.value })
    d.snack(`GEM YT arranged the video’s tiles for a ${SIZE_WORDS[size]} widget. Drag the lines and fold the panels as you like: this size remembers how you leave it.`)
  })
  return { tilesOn, barFolded, compactSaved, keepCompact, nowInfo, media, owner, watchNow, stopWatching, nowWhat, nowState, nowLine, canPip, pipState, togglePip, nextUrl, playNext, syncJob, hubGrid, watchLayout, layoutSize, layouts, sizesTold, showSizeLayout, currentUrl, compactPlayer, inToolbar, showTiles, placeRegions, barHidden, toggleBar, toggleTiles, setWatchLayout }
}
