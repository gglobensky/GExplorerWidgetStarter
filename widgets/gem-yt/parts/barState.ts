// 0.25.0: what the bar (parts/Bar.vue) shares with Widget.vue: Widget.vue keeps the state and provides it; the bar
// shows it. A step of the refactor (GEM Shell's claude/gem-yt-conversion-design.md): the next one moves the state into
// composables of its own, and this becomes their store.
import type { ComputedRef, InjectionKey, Ref } from 'vue'
import type { Channel } from '../core/items'
import type { Filter, Mode, Page, RibbonLook, SortBy } from '../core/pages'
import type { useTags } from '../use/tags'

type Tags = ReturnType<typeof useTags>

export interface GemYtBar extends Pick<Tags, 'tags' | 'tagId' | 'currentTag' | 'picked' | 'naming' | 'nameDraft' | 'nameInput' |
  'confirmingDelete' | 'setTag' | 'startNaming' | 'commitName' | 'deleteTag'> {
  PAGES: ReadonlyArray<{ value: Page; label: string; title: string }>
  SORTS: ReadonlyArray<{ value: SortBy; label: string }>
  FILTERS: ReadonlyArray<{ value: Filter; label: string }>
  /** GEM Shell reads YouTube's pages (sdk.pageData): GEM YT mode is offered */
  hasPages: boolean
  /** The bar's groups fill their rows (a narrow widget) */
  narrow: ComputedRef<boolean>
  mode: Ref<Mode>
  showStandard(url?: string): Promise<void>
  showPage(p: Page): void
  showPages(): void
  // Standard mode: the page in the web surface
  page: { back(): void; forward(): void; reload(): void; mute(on: boolean): void }
  home(): Promise<void>
  sound: Ref<{ playing: boolean; muted: boolean }>
  shield: Ref<{ page: number; on: boolean } | null>
  showBlocking(ev: MouseEvent): Promise<void>
  mobile: Ref<boolean>
  tilesOn: Ref<boolean>
  toggleTiles(): void
  // GEM YT mode
  scanInfo: Ref<{ done: number; total: number; running: boolean; paused: boolean } | null>
  channelBackLabel: ComputedRef<string>
  closeChannel(): void
  channels: Ref<Channel[]>
  byName: ComputedRef<Channel[]>
  loading: Ref<boolean>
  stocking: ComputedRef<boolean>
  tagSuggestions: ComputedRef<Array<{ term: string; channels: unknown[] }>>
  savePick(): void
  setPicked(ids: string[]): void
  sortBy: Ref<SortBy>
  setSort(ev: Event): void
  toStart(): void
  filter: Ref<Filter>
  setFilter(ev: Event): void
  filterCounts: ComputedRef<Map<Filter, number>>
  filterLabel(f: Filter): string
  topicChoices: ComputedRef<Array<{ value: Filter; label: string; count: number }>>
  hiddenHere: ComputedRef<number>
  showEverything(): void
  query: Ref<string>
  hasMenu: ComputedRef<boolean>
  openChannelList(ev: MouseEvent): void
  jump(ev: Event): void
  ribbonLook: Ref<RibbonLook>
  setRibbon(look: RibbonLook): void
  reloadHere(): void
}

export const GEM_YT_BAR: InjectionKey<GemYtBar> = Symbol('gem-yt-bar')
