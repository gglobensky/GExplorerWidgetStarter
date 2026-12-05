// standard — Standard mode (0.1) (moved from Widget.vue, GEM YT 0.27.0: the same code, what it needs from the rest read through d)
import { ref, watch, nextTick } from 'vue'
import type { Saved, Page, Filter, Mode, RibbonLook, RibbonPicture, SortBy } from '../core/pages'
import type { WidgetSettings, LiveDoc } from 'gexplorer/widgets'
import type { Ref } from 'vue'

/** What Standard needs from the rest of GEM YT (Widget.vue passes it, read when used). */
export interface StandardDeps {
  readonly HOME: string
  readonly canPip: Ref<boolean, boolean>
  readonly creatorEncouraged: Ref<boolean | null, boolean | null>
  readonly currentUrl: Ref<string, string>
  readonly encouragedCount: Ref<number | null, number | null>
  readonly lastPage: Ref<Page>
  readonly learnSuggestions: (fresh: boolean) => Promise<void>
  readonly loadChannels: (fresh: boolean) => Promise<void>
  readonly loadFeeds: (fresh: boolean) => void
  readonly loading: Ref<boolean, boolean>
  readonly mode: Ref<Mode>
  readonly problem: Ref<{ text: string; action?: 'standard' | 'retry' } | null>
  readonly readEncouraged: () => Promise<void>
  readonly readNow: Set<string>
  readonly settings: WidgetSettings | undefined
  readonly state: LiveDoc<{ url: string; mode: Mode; page: Page; filter: Filter; aisle: string | null; picked: string[]; sortBy: SortBy; tiles: boolean; watchLayout: unknown; watchLayouts: unknown; sizesTold: string[]; ribbon: RibbonLook; ribbonPicture: RibbonPicture | null; ribbonChannel: string | null; barFolded: boolean; compact: unknown; }> | undefined
  readonly syncJob: () => void
  readonly tilesOn: Ref<boolean, boolean>
  readonly watchNow: () => Promise<void>
  readonly web: any
}

export function useStandard(d: StandardDeps) {
  const frame = ref<HTMLElement | null>(null)
  const status = ref('')
  const sound = ref<{ playing: boolean; muted: boolean }>({ playing: false, muted: false })
  const shield = ref<{ page: number; on: boolean } | null>(null)
  const mobile = ref(false)
  let surface: any = null
  const offs: Array<() => void> = []
  let saveTimer: ReturnType<typeof setTimeout> | null = null

  function isYouTube(url: unknown): url is string {
    if (typeof url !== 'string') return false
    try { const h = new URL(url).hostname; return h === 'youtube.com' || h.endsWith('.youtube.com') } catch { return false }
  }

  function pagesSetting(): 'auto' | 'desktop' | 'mobile' {
    const v = d.settings?.values?.pages
    return v === 'desktop' || v === 'mobile' ? v : 'auto'
  }
  /**
   * 0.14.1: the version asked of YouTube. With ▤ Tiles on, 'auto' means desktop: the tiles are YouTube's desktop page's
   * parts (the rules' regions). A narrow widget (under 560 px) got the mobile page, whose parts the regions don't find:
   * the whole page showed under the tiles, and m.youtube.com's player paused itself. Mobile only when you choose it.
   */
  function versionWanted(): 'auto' | 'desktop' | 'mobile' {
    const v = pagesSetting()
    return v === 'auto' && d.tilesOn.value ? 'desktop' : v
  }

  function save(patch: Partial<Saved>) {
    if (!d.state) return
    d.state.value.value = { ...(d.state.value.value ?? { url: d.HOME }), ...patch }
    d.state.changed()
  }

  /** The copy's last YouTube page, saved a moment after it settles (not Google's sign-in pages). */
  function remember(url: string) {
    if (!isYouTube(url)) return
    if (saveTimer) clearTimeout(saveTimer)
    saveTimer = setTimeout(() => save({ url }), 1500)
  }

  async function openSurface(url: string) {
    if (surface || !d.web) return
    // 0.15.0: the page kept by GEM YT's job (key "main") comes back as it is
    const s = await d.web.surface(frame.value!, { url, version: versionWanted(), key: 'main' })
    if (!s || s.ok === false) { status.value = `YouTube can’t be shown: ${s?.error ?? s?.reason}`; return }
    surface = s
    d.canPip.value = typeof s?.pip === 'function'   // 0.14.0
    mobile.value = s.version === 'mobile'
    d.currentUrl.value = s.url ?? url
    offs.push(s.onNavigate((u: string) => { remember(u); d.currentUrl.value = u; mobile.value = s.version === 'mobile' }))
    if (d.tilesOn.value && d.mode.value === 'standard') void d.watchNow()
    if (typeof s.blocked === 'number') {
      shield.value = { page: s.blocked, on: !!s.blocking }
      const off = s.onBlocked?.((b: { page: number; blocking: boolean; encouraged?: number; creatorEncouraged?: boolean }) => {
        shield.value = { page: b.page, on: b.blocking }
        // 0.8.0: GEM Shell's Encourage this creator: the count (the plaque) and whether this video's creator is one
        if (typeof b.encouraged === 'number') d.encouragedCount.value = b.encouraged
        d.creatorEncouraged.value = typeof b.creatorEncouraged === 'boolean' ? b.creatorEncouraged : null
      })
      if (off) offs.push(off)
    }
    const offAudio = s.onAudio?.((a: { playing: boolean; muted: boolean }) => { sound.value = a })
    if (offAudio) offs.push(offAudio)
    const offSettings = d.settings?.onChange((_values: unknown, key: string | null) => {
      if (key === 'pages' || key === null) s.setVersion?.(versionWanted())
      if (key === 'hidden' || key === null) d.syncJob()   // 0.15.0
    })
    d.syncJob()   // 0.15.0: a page taken back is held again at once
    // 0.14.1: ▤ Tiles on or off changes what 'auto' means
    offs.push(watch(d.tilesOn, () => { if (s.versionMode !== versionWanted()) s.setVersion?.(versionWanted()) }))
    if (offSettings) offs.push(offSettings)
  }

  async function showStandard(url?: string) {
    d.mode.value = 'standard'
    save({ mode: 'standard' })
    await nextTick()
    if (!surface) await openSurface(url ?? (isYouTube(d.state?.value.value?.url) ? d.state!.value.value.url : d.HOME))
    else if (url) {
      const r = await surface.load(url)
      if (r && !r.ok) status.value = `Not loaded: ${r.error ?? r.reason}`
    }
  }

  /** 0.4.0: a page of GEM YT (Feed, Creators, Discover). */
  function showPage(p: Page) {
    d.mode.value = p
    d.lastPage.value = p
    save({ mode: p, page: p })
    if (!d.readNow.has('subscriptions') && !d.problem.value && !d.loading.value) void d.loadChannels(false)
    if (p === 'discover') void d.learnSuggestions(false)
    if (p === 'feed') d.loadFeeds(false)
    void d.readEncouraged()
  }
  function showPages() { showPage(d.lastPage.value) }
  return { frame, status, sound, shield, mobile, offs, save, showStandard, showPage, showPages, get surface() { return surface }, set surface(v: typeof surface) { surface = v }, get saveTimer() { return saveTimer }, set saveTimer(v: typeof saveTimer) { saveTimer = v } }
}
