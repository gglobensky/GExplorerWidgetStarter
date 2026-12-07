<script setup lang="ts">
// GEM YT: YouTube in GEM Shell. History: CHANGELOG.md. Two modes, per copy (its state):
//   - Standard: the real youtube.com in a web surface (sdk.web()): back, forward, reload, home, sound, the ad blocking
//     shield. On a video's page, its parts in tiles (WatchTiles: page regions), or, in the sidebar, the compact player
//     (CompactTiles); in the toolbar, a strip whose panel shows the video or the list (ToolbarStrip, ToolbarPanel).
//     A job holds the page while GEM YT is hidden (its sound, the video in the tray's card, or paused).
//   - GEM YT: its own pages, from YouTube's pages read by GEM Shell with rules/youtube.json (sdk.pageData('youtube'):
//     GEM Shell asks once, paces the reads, caches pictures): Feed, Creators (your channels as tiles, filtered by tag
//     and Show), Discover (channels YouTube suggests or your channels feature), a channel's page.
// What it learns is kept between starts (core/memory.ts: the memory and the ledger); a slow background survey reads the
// channels not read yet. core/ is pure (no SDK, no Vue); parts/ are the pages and tiles; use/ the composables.
// 0.27.0: each part of GEM YT's work is a composable of its own in use/ (moved from here as it was: Standard mode,
// the tiles, the toolbar's strip, your channels, the ledger, topics, Since you were here, scans, More videos, what's in
// view, the channel list, Creators, a channel's page, Feed, Discover, the memory, the ribbon). Each says what it needs
// from the others (its Deps interface); this file wires them in order (each reads the others when it uses them),
// keeps the copy's state, its life, and what the template and the bar show.
import { computed, inject, onBeforeUnmount, onMounted, provide, ref } from 'vue'
// 0.16.0: the placement (sidebar: the compact player). 0.25.0: where it is comes from GEM Shell's context (ctx.place);
// the prop stays declared so GEM Shell's placement isn't put on the root element.
defineProps<{ placement?: { context?: string } }>()
import type { WidgetSdk } from 'gexplorer/widgets'
import { useGemContext } from 'gexplorer/widgets'
// 0.25.0: library-ui is gone (its stylesheet gave the bar's pickers their look: they're GEM Shell's lists now)
import type { Filter, Mode, Page, RibbonLook, RibbonPicture, SortBy } from './core/pages'
import Bar from './parts/Bar.vue'
import { GEM_YT_BAR, type GemYtBar } from './parts/barState'
import { tagNamed } from './core/tags'
import { hiddenCount } from './core/discover'
import CreatorsPart from './parts/CreatorsPart.vue'
import WatchTiles from './parts/WatchTiles.vue'
import CompactTiles from './parts/CompactTiles.vue'
import { readCompact } from './parts/compactState'   // 0.20.0
import ToolbarStrip from './parts/ToolbarStrip.vue'   // 0.18.0
import { LAYOUT_SIZES, readLayout, sizeFor, type LayoutSize, type WatchLayout } from './core/watchLayout'
import DiscoverPart from './parts/DiscoverPart.vue'
import FeedPart from './parts/FeedPart.vue'
import ChannelVideosPart from './parts/ChannelVideosPart.vue'
import Ribbon from './parts/Ribbon.vue'

import { useTags } from './use/tags'
import { useRibbon } from './use/ribbon'
import { useDiscover } from './use/discover'
import { useFeed } from './use/feed'
import { useScan } from './use/scan'
import { useChannelPage } from './use/channelPage'
import { useLedger } from './use/ledger'
import { useCreators } from './use/creators'
import { useTopics } from './use/topics'
import { useMoreVideos } from './use/moreVideos'
import { useInView } from './use/inView'
import { useChannelList } from './use/channelList'
import { useMemory } from './use/memory'
import { useSince } from './use/since'
import { useTiles } from './use/tiles'
import { useStrip } from './use/strip'
import { useStandard } from './use/standard'
import { useChannels } from './use/channels'

const HOME = 'https://www.youtube.com/'
const THUMB = { width: 320, height: 180 }
const AVATAR = { width: 96, height: 96 }
/** 0.4.0: a banner on a Creators tile (YouTube's are 6.2 : 1) */
const BANNER = { width: 640, height: 104 }

const sdk = inject<WidgetSdk>('widgetSdk')
// 2026-12-03: GEM Shell's context (its box, the settled size); 0.25.0: also where GEM YT is (ctx.place)
const gemCtx = useGemContext()
// 0.27.0: GEM Shell's snackbar (was the ribbon's section's; every section uses it)
function snack(text: string) { void (sdk as any)?.ui?.()?.snack?.({ text }) }
const web = (sdk as any)?.web?.()
const yt = (sdk as any)?.pageData?.('youtube')
const settings = sdk?.settings?.()
const data = sdk?.instanceData?.()
const state = data?.live('state', () => ({ url: HOME, mode: 'feed' as Mode, page: 'feed' as Page, filter: 'all' as Filter, aisle: null as string | null, picked: [] as string[], sortBy: 'latest' as SortBy, tiles: true, watchLayout: null as unknown, watchLayouts: null as unknown, sizesTold: [] as string[], ribbon: 'banner' as RibbonLook, ribbonPicture: null as RibbonPicture | null, ribbonChannel: null as string | null, barFolded: false, compact: null as unknown }))

/** 0.4.0: GEM YT's pages and Standard mode (their types: core/pages.ts) */
const PAGES: Array<{ value: Page; label: string; title: string }> = [
  // 1.0, part 2: Feed first (what's new for you)
  { value: 'feed', label: '☰ Feed', title: 'What’s new: since you were here, the latest from your channels, You may like' },
  { value: 'creators', label: '◉ Creators', title: 'Your channels as tiles: their rhythm, topics and tags' },
  { value: 'discover', label: '✦ Discover', title: 'Channels YouTube keeps suggesting that you don’t follow' },
]
const isPage = (v: unknown): v is Page => v === 'feed' || v === 'creators' || v === 'discover'
/** The page shown last (Standard mode's way back). */
const lastPage = ref<Page>('feed')
const mode = ref<Mode>('feed')

// ── Standard mode (0.1) ─────────────────────────────────────────────────────────────────────────────────────────────
const standardLets = useStandard({
  get HOME() { return HOME }, get canPip() { return canPip }, get creatorEncouraged() { return creatorEncouraged },
  get currentUrl() { return currentUrl }, get encouragedCount() { return encouragedCount },
  get lastPage() { return lastPage }, get learnSuggestions() { return learnSuggestions },
  get loadChannels() { return loadChannels }, get loadFeeds() { return loadFeeds }, get loading() { return loading },
  get mode() { return mode }, get problem() { return problem }, get readEncouraged() { return readEncouraged },
  get readNow() { return readNow }, get settings() { return settings }, get state() { return state },
  get syncJob() { return syncJob }, get tilesOn() { return tilesOn }, get watchNow() { return watchNow },
  get web() { return web },
})
/** Its variables other parts change or read as they change (surface, saveTimer) */
const { frame, status, sound, shield, mobile, offs, save, showStandard, showPage, showPages } = standardLets

// ── 1.0, part 1: the watch page in tiles (parts/WatchTiles.vue, core/watchLayout.ts) ───────────────────────────
const { tilesOn, barFolded, compactSaved, keepCompact, nowInfo, media, owner, watchNow, stopWatching, nowWhat,
  nowState, nowLine, canPip, pipState, togglePip, nextUrl, playNext, syncJob, hubGrid, watchLayout, layoutSize,
  layouts, sizesTold, showSizeLayout, currentUrl, compactPlayer, inToolbar, showTiles, placeRegions, barHidden,
  toggleBar, toggleTiles, setWatchLayout } = useTiles({
  get gemCtx() { return gemCtx }, get mode() { return mode }, get save() { return save }, get sdk() { return sdk },
  get settings() { return settings }, get snack() { return snack }, get status() { return status },
  get surface() { return standardLets.surface },
})

// ── The toolbar: a strip and its panel (use/toolbar.ts) ─────────────────────────────────────────────────────────────
const { watchingVideo, stripTitle, stripAvatar, stripInitial, canMedia, panelView, openPanel, toggleMedia,
  toggleMute, closePanel, playingChannel, playingCard, playingInfo, votes, openVotesCredit, quickComment,
  openPlayingChannel, openHandle, home, encouragedCount, creatorEncouraged, encouragedIds, readEncouraged,
  readEncouragedIds, encourageMenu, showBlocking } = useStrip({
  get AVATAR() { return AVATAR }, get BANNER() { return BANNER }, get HOME() { return HOME },
  get OPEN() { return OPEN }, get cardOf() { return cardOf }, get channels() { return channels },
  get compactPlayer() { return compactPlayer }, get currentUrl() { return currentUrl },
  get followed() { return followed }, get frame() { return frame }, get ledger() { return ledger },
  get ledgerVersion() { return ledgerVersion }, get media() { return media }, get nowInfo() { return nowInfo },
  get nowLine() { return nowLine }, get nowWhat() { return nowWhat }, get openCreator() { return openCreator },
  get owner() { return owner }, get picture() { return picture }, get sdk() { return sdk },
  get settings() { return settings }, get showTiles() { return showTiles }, get snack() { return snack },
  get sound() { return sound }, get status() { return status }, get surface() { return standardLets.surface },
  get web() { return web },
})

// ── GEM YT mode (0.2) ───────────────────────────────────────────────────────────────────────────────────────────────
const { channels, videos, pictures, noPicture, feeds, loading, reading, problem, readNow, verified, ledger,
  ledgerVersion, surveyId, channelOrder, ordered, followed, time, orderChannels } = useChannels({
  get encouragedCount() { return encouragedCount }, get readEncouragedIds() { return readEncouragedIds },
  get settleOrder() { return settleOrder },
})

// ── 0.3.1: what the ledger says of each channel: its rhythm, quiet (put away), overdue; the filter ──────────────────
const { DEAD_MS, quietMs, now, nowTimer, infos, filter, sortBy, SORTS, passes } = useLedger({
  get channels() { return channels }, get encouragedIds() { return encouragedIds }, get ledger() { return ledger },
  get ledgerVersion() { return ledgerVersion }, get settings() { return settings }, get time() { return time },
  get videos() { return videos },
})

// ── 0.3.5: topics and search (topics.ts) ──────────────────────────────────────────────────────────────────────────
const { topics, topicChoices, isFilter, filterLabel, query, found, FILTERS, filterCounts, setSort, toStart,
  setFilter } = useTopics({
  get channels() { return channels }, get creatorsPart() { return creatorsPart }, get filter() { return filter },
  get ledger() { return ledger }, get ledgerVersion() { return ledgerVersion }, get passes() { return passes },
  get save() { return save }, get settleOrder() { return settleOrder }, get sortBy() { return sortBy },
  get videos() { return videos },
})

// ── Your tags (use/tags.ts) ──────────────────────────────────────────────────────────────────────────────────────────
const { tagsDoc, tags, tagId, currentTag, addMembers, adoptTopic, picked, naming, nameDraft, nameInput, confirmingDelete, tagsChanged, showTag, setTag, startNaming, commitName, deleteTag, toggleIn } =
  useTags({
    sdk, remember: id => save({ aisle: id }), settle: () => settleOrder(), setPicked: ids => setPicked(ids),
    keywordsOf: id => { void ledgerVersion.value; return ledger.value.channels[id]?.about?.k }, channelIds: () => channels.value.map(c => c.id),
  })
/** Keywords your creators share that aren't a tag yet: offered in the Tag picker (picking one adopts it) */
const tagSuggestions = computed(() => topics.value.filter(t => !tagNamed(tagsDoc.value, t.term)))

// ── 0.3.3: Since you were here ─────────────────────────────────────────────────────────────────────────────────────
const { visitAt, prevVisit, sinceVideos, settleOrder, scopeIds, shownChannels, feedVideos, byName, explain, OPEN,
  RACK, LATER, queue, picture, loadChannels, loadVideos, takeChannelRead } = useSince({
  get AVATAR() { return AVATAR }, get BANNER() { return BANNER }, get THUMB() { return THUMB },
  get channels() { return channels }, get currentTag() { return currentTag }, get feeds() { return feeds },
  get filter() { return filter }, get followed() { return followed }, get found() { return found },
  get inViewLets() { return inViewLets }, get infos() { return infos }, get ledger() { return ledger },
  get ledgerChanged() { return ledgerChanged }, get loading() { return loading },
  get memoryLets() { return memoryLets }, get merged() { return merged }, get mode() { return mode },
  get noPicture() { return noPicture }, get ordered() { return ordered }, get passes() { return passes },
  get picked() { return picked }, get pictures() { return pictures }, get problem() { return problem },
  get quietMs() { return quietMs }, get readNow() { return readNow }, get reading() { return reading },
  get refreshed() { return refreshed }, get saveSoon() { return saveSoon },
  get scanChannels() { return scanChannels }, get sortBy() { return sortBy }, get time() { return time },
  get verified() { return verified }, get videos() { return videos }, get yt() { return yt },
})

// ── Scanning your channels (GEM Shell's scans: sdk.pageData('youtube').scan) ───────────────────────────────────────
const scanLets = useScan({
  get LATER() { return LATER }, get alive() { return memoryLets.alive }, get channels() { return channels },
  get ledger() { return ledger }, get snack() { return snack }, get takeChannelRead() { return takeChannelRead },
  get yt() { return yt },
})
/** Its variables other parts change or read as they change (scanOff) */
const { SCAN_KIND, scanInfo, scanChannels, merged } = scanLets

// ── 0.3.8: More videos (a channel's department) ──────────────────────────────────────────────────────────────────
const moreVideosLets = useMoreVideos({
  get OPEN() { return OPEN }, get THUMB() { return THUMB }, get discoverChanged() { return discoverChanged },
  get discoverDoc() { return discoverDoc }, get explain() { return explain }, get feedVideos() { return feedVideos },
  get feeds() { return feeds }, get followed() { return followed }, get ledger() { return ledger },
  get ledgerChanged() { return ledgerChanged }, get merged() { return merged },
  get orderChannels() { return orderChannels }, get picture() { return picture }, get problem() { return problem },
  get readNow() { return readNow }, get reading() { return reading }, get saveSoon() { return saveSoon },
  get videos() { return videos }, get yt() { return yt },
})
/** Its variables other parts change or read as they change (deepIds) */
const { MORE_MAX, loadingMore, loadMore, canMore, loadFeed } = moreVideosLets

// ── Channels in view (0.2.3; 1.0: Creators' tiles) ────────────────────────────────────────────────────────────────
const inViewLets = useInView({
  get RACK() { return RACK }, get channels() { return channels }, get loadVideos() { return loadVideos },
  get openCreator() { return openCreator }, get problem() { return problem }, get readNow() { return readNow },
  get reading() { return reading },
})
/** Its variables other parts change or read as they change (refreshing, wanted, readsRunning) */
const { refreshed, runReads, jump } = inViewLets

// ── 0.3.4 / 0.3.6: the channel list (GEM Shell's menu: typing jumps, long lists paged, avatars) ──────────────────
const channelListLets = useChannelList({
  get addMembers() { return addMembers }, get byName() { return byName }, get channelSort() { return channelSort },
  get channels() { return channels }, get currentTag() { return currentTag }, get filter() { return filter },
  get filterLabel() { return filterLabel }, get found() { return found }, get infos() { return infos },
  get learnSuggestions() { return learnSuggestions }, get loadChannels() { return loadChannels },
  get loadFeeds() { return loadFeeds }, get loadSorted() { return loadSorted },
  get loadVideos() { return loadVideos }, get mode() { return mode }, get now() { return now },
  get openCreator() { return openCreator }, get passes() { return passes }, get picked() { return picked },
  get pictures() { return pictures }, get problem() { return problem }, get query() { return query },
  get save() { return save }, get scopeIds() { return scopeIds }, get sdk() { return sdk },
  get settleOrder() { return settleOrder }, get showTag() { return showTag }, get sortKey() { return sortKey },
  get sorted() { return sorted }, get sortedLevel() { return sortedLevel }, get startNaming() { return startNaming },
  get tagsChanged() { return tagsChanged }, get tagsDoc() { return tagsDoc }, get toggleIn() { return toggleIn },
  get viewedChannel() { return viewedChannel },
})
/** Its variables other parts change or read as they change (listMenu) */
const { setPicked, savePick, openChannelList, hiddenHere, showEverything, hasMenu, reloadHere, retry } = channelListLets

// ── 0.4.0: Creators (parts/CreatorsPart.vue) ─────────────────────────────────────────────────────────────────────
const { creatorsPart, cardOf, creatorCards, creatorsEmpty, onCreatorsRange, openCreator } = useCreators({
  get AVATAR() { return AVATAR }, get BANNER() { return BANNER }, get DEAD_MS() { return DEAD_MS },
  get OPEN() { return OPEN }, get RACK() { return RACK }, get channelSort() { return channelSort },
  get channelView() { return channelView }, get channels() { return channels },
  get currentTag() { return currentTag }, get hiddenHere() { return hiddenHere }, get infos() { return infos },
  get isPage() { return isPage }, get lastPage() { return lastPage }, get ledger() { return ledger },
  get ledgerVersion() { return ledgerVersion }, get loadVideos() { return loadVideos }, get mode() { return mode },
  get noPicture() { return noPicture }, get now() { return now }, get picture() { return picture },
  get pictures() { return pictures }, get readEncouraged() { return readEncouraged },
  get readNow() { return readNow }, get reading() { return reading }, get runReads() { return runReads },
  get shownChannels() { return shownChannels }, get tags() { return tags }, get tagsDoc() { return tagsDoc },
  get topics() { return topics }, get wanted() { return inViewLets.wanted }, set wanted(v) { inViewLets.wanted = v },
})

// ── 0.9.0: a channel's videos (parts/ChannelVideosPart.vue) ─────────────────────────────────────────────────────
const { channelView, viewedChannel, channelCard, channelSort, sorted, sortedLevel, sortKey, loadSorted,
  setChannelSort, channelSorts, channelSection, channelMore, channelBackLabel, closeChannel, channelMoreVideos,
  openChannelPage, newTagFor, showTopic } = useChannelPage({
  get MORE_MAX() { return MORE_MAX }, get OPEN() { return OPEN }, get PAGES() { return PAGES },
  get THUMB() { return THUMB }, get adoptTopic() { return adoptTopic }, get canMore() { return canMore },
  get cardOf() { return cardOf }, get channels() { return channels }, get creatorsPart() { return creatorsPart },
  get explain() { return explain }, get lastPage() { return lastPage }, get ledgerVersion() { return ledgerVersion },
  get loadMore() { return loadMore }, get loadingMore() { return loadingMore }, get picture() { return picture },
  get problem() { return problem }, get reading() { return reading }, get showPage() { return showPage },
  get showStandard() { return showStandard }, get startNaming() { return startNaming },
  get videoCard() { return videoCard }, get videos() { return videos }, get yt() { return yt },
})

// ── 1.0, part 2: Feed (parts/FeedPart.vue) ───────────────────────────────────────────────────────────────────────
const { loadFeeds, videoCard, feedSections, onFeedShown } = useFeed({
  get AVATAR() { return AVATAR }, get LATER() { return LATER }, get OPEN() { return OPEN },
  get THUMB() { return THUMB }, get channels() { return channels }, get currentTag() { return currentTag },
  get feedVideos() { return feedVideos }, get feeds() { return feeds }, get followed() { return followed },
  get loadFeed() { return loadFeed }, get mode() { return mode }, get noPicture() { return noPicture },
  get now() { return now }, get picture() { return picture }, get pictures() { return pictures },
  get prevVisit() { return prevVisit }, get reading() { return reading }, get scopeIds() { return scopeIds },
  get sinceVideos() { return sinceVideos }, get time() { return time },
})

// ── 0.4.0: Discover (parts/DiscoverPart.vue, core/discover.ts) ──────────────────────────────────────────────────
const discoverLets = useDiscover({
  get AVATAR() { return AVATAR }, get LATER() { return LATER }, get OPEN() { return OPEN },
  get THUMB() { return THUMB }, get canSave() { return canSave }, get channels() { return channels },
  get followed() { return followed }, get loadFeed() { return loadFeed }, get mode() { return mode },
  get ordered() { return ordered }, get picture() { return picture }, get pictures() { return pictures },
  get readFeatured() { return readFeatured }, get readNow() { return readNow }, get reading() { return reading },
  get sdk() { return sdk }, get showStandard() { return showStandard }, get snack() { return snack },
  get tags() { return tags }, get yt() { return yt },
})
/** Its variables other parts change or read as they change (discoverTimer) */
const { discoverDoc, discoverChanged, saveDiscover, discoverCards, hideAllFeaturedBy, learning, learnSuggestions,
  discoverPicture, openSuggested, hideSuggestion, unhideSuggestions, playVideo } = discoverLets

// ── Memory (0.3.0): memory.ts ────────────────────────────────────────────────────────────────────────────────────
const memoryLets = useMemory({
  get LATER() { return LATER }, get SCAN_KIND() { return SCAN_KIND }, get channelOrder() { return channelOrder },
  get channels() { return channels }, get currentTag() { return currentTag },
  get discoverChanged() { return discoverChanged }, get discoverDoc() { return discoverDoc },
  get explain() { return explain }, get feeds() { return feeds }, get followed() { return followed },
  get inViewLets() { return inViewLets }, get ledger() { return ledger },
  get ledgerVersion() { return ledgerVersion }, get loadVideos() { return loadVideos },
  get loading() { return loading }, get mode() { return mode }, get moreVideosLets() { return moreVideosLets },
  get ordered() { return ordered }, get pictures() { return pictures }, get prevVisit() { return prevVisit },
  get problem() { return problem }, get readNow() { return readNow }, get reading() { return reading },
  get sdk() { return sdk }, get settleOrder() { return settleOrder }, get surveyId() { return surveyId },
  get tagId() { return tagId }, get tagsDoc() { return tagsDoc }, get videos() { return videos },
  get visitAt() { return visitAt }, get yt() { return yt },
})
/** Its variables other parts change or read as they change (lastMiss, alive, surveyTimer, saveTimer2, ledgerTimer) */
const { canSave, stocking, ledgerChanged, saveLedger, saveSoon, saveMemory, loadMemory, readFeatured, nextSurvey } = memoryLets

// ── 1.0, part 3: the header ribbon (parts/Ribbon.vue) ─────────────────────────────────────────────────────────────
const { ribbonLook, ribbonPicture, ribbonChannel, rootEl, rootW, ribbonShown, ribbonOwner, ribbonImage, setRibbon,
  ribbonMenu } = useRibbon({
  get BANNER() { return BANNER }, get OPEN() { return OPEN }, get channels() { return channels },
  get gemCtx() { return gemCtx }, get layoutSize() { return layoutSize }, get ledger() { return ledger },
  get ledgerVersion() { return ledgerVersion }, get picture() { return picture }, get pictures() { return pictures },
  get playingChannel() { return playingChannel }, get save() { return save }, get sdk() { return sdk },
  get showSizeLayout() { return showSizeLayout }, get snack() { return snack }, get yt() { return yt },
})

// ── Life ────────────────────────────────────────────────────────────────────────────────────────────────────────────
onMounted(async () => {
  if (!web) { status.value = 'GEM Shell can’t show web pages here.' }
  await state?.ready.catch(() => { })
  await settings?.ready.catch(() => { })
  const savedPage = state?.value.value?.page ?? state?.value.value?.mode
  if (isPage(savedPage)) lastPage.value = savedPage
  // 1.0: the watch page's tiles (on unless turned off) and their layout
  tilesOn.value = state?.value.value?.tiles !== false
  barFolded.value = state?.value.value?.barFolded === true   // 0.19.0
  compactSaved.value = readCompact(state?.value.value?.compact)   // 0.20.0
  // 0.11.0: a layout per size (0.10's one layout is the wide one)
  const saved = state?.value.value?.watchLayouts as Record<string, unknown> | null | undefined
  const kept: Partial<Record<LayoutSize, WatchLayout>> = {}
  for (const size of LAYOUT_SIZES) {
    const raw = saved && typeof saved === 'object' ? saved[size] : size === 'wide' ? state?.value.value?.watchLayout : undefined
    if (raw) kept[size] = readLayout(raw, hubGrid.cols, hubGrid.rows, size)
  }
  layouts.value = kept
  const told = state?.value.value?.sizesTold
  if (Array.isArray(told)) sizesTold.value = told.filter((x: unknown): x is string => typeof x === 'string').slice(0, 3)
  if (rootEl.value?.clientWidth) layoutSize.value = sizeFor(rootEl.value.clientWidth, null)
  showSizeLayout()
  // 1.0, part 3: the ribbon
  const rl = state?.value.value?.ribbon
  if (rl === 'banner' || rl === 'picture' || rl === 'theme' || rl === 'off') ribbonLook.value = rl
  const rp = state?.value.value?.ribbonPicture as RibbonPicture | null | undefined
  if (rp && typeof rp.assetId === 'string' && typeof rp.url === 'string' && rp.url.startsWith('/')) ribbonPicture.value = { assetId: rp.assetId, url: rp.url }
  if (ribbonLook.value === 'picture' && !ribbonPicture.value) ribbonLook.value = 'banner'
  const rc = state?.value.value?.ribbonChannel
  if (typeof rc === 'string') ribbonChannel.value = rc
  mode.value = inToolbar.value || state?.value.value?.mode === 'standard' || !yt ? 'standard' : lastPage.value   // 0.18.0: the toolbar plays
  const f = state?.value.value?.filter
  if (isFilter(f)) filter.value = f
  const a = state?.value.value?.aisle
  if (typeof a === 'string') tagId.value = a
  const sb = state?.value.value?.sortBy
  if (SORTS.some(x => x.value === sb)) sortBy.value = sb as SortBy
  const pk = state?.value.value?.picked
  if (Array.isArray(pk)) picked.value = pk.filter((x: unknown): x is string => typeof x === 'string').slice(0, 1000)
  if (yt) await loadMemory()
  if (mode.value === 'standard') await showStandard()
  else { void loadChannels(false); if (mode.value === 'discover') void learnSuggestions(false); if (mode.value === 'feed') loadFeeds(false) }
  if (yt) nextSurvey()
  void readEncouraged()
})

// ── 0.25.0: the bar (parts/Bar.vue) shows what's here (parts/barState.ts) ─────────────────────────────────────────────────
/** The bar's groups fill their rows in a narrow widget (its settled width; outside GEM Shell, as measured) */
const narrow = computed(() => { const w = gemCtx.settled.width || rootW.value; return w > 0 && w <= 760 })
/** The page's moves (the surface is made later and isn't reactive: asked when clicked) */
const page = {
  back: () => { standardLets.surface?.back() },
  forward: () => { standardLets.surface?.forward() },
  reload: () => { standardLets.surface?.reload() },
  mute: (on: boolean) => { standardLets.surface?.mute?.(on) },
}
provide(GEM_YT_BAR, {
  PAGES, SORTS, FILTERS, hasPages: !!yt, narrow, mode, showStandard, showPage, showPages,
  page, home, sound, shield, showBlocking, mobile, tilesOn, toggleTiles,
  scanInfo, channelBackLabel, closeChannel, channels, byName, loading, stocking,
  tags, tagId, currentTag, picked, naming, nameDraft, nameInput, confirmingDelete, setTag, startNaming, commitName, deleteTag,
  tagSuggestions, savePick, setPicked, sortBy, setSort, toStart, filter, setFilter, filterCounts, filterLabel, topicChoices,
  hiddenHere, showEverything, query, hasMenu, openChannelList, jump, ribbonLook, setRibbon, reloadHere,
} satisfies GemYtBar)

onBeforeUnmount(() => {
  scanLets.scanOff?.(); scanLets.scanOff = null
  closePanel()
  if (compactPlayer.value) try { (sdk as any)?.ui?.()?.setHeaderStatus?.(null) } catch { /* a preview */ }
  for (const off of offs) off()
  if (standardLets.saveTimer) { clearTimeout(standardLets.saveTimer); standardLets.saveTimer = null }
  queue.length = 0
  inViewLets.wanted = []
  memoryLets.alive = false
  if (memoryLets.surveyTimer) clearTimeout(memoryLets.surveyTimer)
  memoryLets.surveyTimer = null
  channelListLets.listMenu?.close()
  clearInterval(nowTimer)
  if (discoverLets.discoverTimer) { clearTimeout(discoverLets.discoverTimer); discoverLets.discoverTimer = null; void saveDiscover() }
  // 0.3.0: what's pending is saved now
  if (memoryLets.saveTimer2) { clearTimeout(memoryLets.saveTimer2); memoryLets.saveTimer2 = null; void saveMemory() }
  if (memoryLets.ledgerTimer) { clearTimeout(memoryLets.ledgerTimer); memoryLets.ledgerTimer = null; void saveLedger() }
  stopWatching()
  state?.release()
  standardLets.surface?.dispose()
})
</script>

<template>
  <div ref="rootEl" class="gem-yt" :class="{ 'in-sidebar': compactPlayer, 'in-toolbar': inToolbar }">
    <!-- 0.18.0: the toolbar's strip (everything else is hidden there; the frame stays, 1 px) -->
    <ToolbarStrip v-if="inToolbar" :title="stripTitle" :avatar="stripAvatar" :initial="stripInitial" :watching="watchingVideo"
                  :playing="!!media?.playing" :muted="sound.muted" :can-next="!!nextUrl" :can-media="canMedia" :panel="panelView"
                  @toggle="toggleMedia" @next="playNext" @mute="toggleMute" @expand="openPanel" />
    <!-- 0.25.0: the bar (parts/Bar.vue) -->
    <Bar v-show="!barHidden" />
    <div v-if="status && mode === 'standard'" class="status">{{ status }}</div>

    <!-- 0.4.0: the GEM parts -->
    <div v-if="mode === 'creators' || mode === 'discover' || mode === 'feed' || mode === 'channel'" class="page">
      <Ribbon v-if="ribbonShown && mode !== 'channel'" :look="ribbonLook === 'off' ? 'theme' : ribbonLook" :image="ribbonImage" :credit="ribbonOwner?.name"
              :channels="channels.length" :encouraged="encouragedCount" @menu="ribbonMenu" />
      <div v-if="problem" class="note" data-gem-skin="note">
        <p>{{ problem.text }}</p>
        <button v-if="problem.action === 'retry'" @click="retry">Try again</button>
        <button v-if="problem.action === 'standard'" @click="showStandard()">Standard mode</button>
      </div>
      <div v-else-if="loading && !channels.length" class="note" data-gem-skin="note"><p>Reading your channels…</p></div>
      <ChannelVideosPart v-else-if="mode === 'channel'" :card="channelCard" :section="channelSection" :now="now" :back-label="channelBackLabel"
                         :more="channelMore" :sorts="channelSorts" :sort="channelSort" @sort="setChannelSort" @back="closeChannel" @play="playVideo" @more="channelMoreVideos" @open-page="openChannelPage" />
      <FeedPart v-else-if="mode === 'feed'" :sections="feedSections" @play="playVideo" @open-channel="openCreator" @shown="onFeedShown" />
      <CreatorsPart v-else-if="mode === 'creators'" ref="creatorsPart" :cards="creatorCards" :tags="tags.aisles" :now="now" :empty="creatorsEmpty"
                    @open="openCreator" @range="onCreatorsRange" @toggle-tag="toggleIn" @new-tag="newTagFor" @show-tag="showTag" @show-topic="showTopic" />
      <DiscoverPart v-else :cards="discoverCards" :now="now" :hidden="hiddenCount(discoverDoc)" :learning="learning" :picture-of="discoverPicture"
                    @open="openSuggested" @hide="hideSuggestion" @hide-by="hideAllFeaturedBy" @play="playVideo" @unhide="unhideSuggestions" @refresh="learnSuggestions(true)" />
    </div>
    <div v-show="mode === 'standard'" ref="frame" class="frame">
      <!-- 1.0: the watch page's tiles, inside the surface's element (our page shows wherever YouTube's parts aren't) -->
      <!-- 0.16.0: in the sidebar, the compact player (the video, then Up next | Queue; ⤢ the list takes the space) -->
      <CompactTiles v-if="showTiles && compactPlayer" :now-line="nowLine" :now-what="nowWhat" :now-state="nowState" :queue="nowInfo.queue" :pip="pipState" :can-next="!!nextUrl" :bar-folded="barFolded" :saved="compactSaved" @save="keepCompact" @fold-bar="toggleBar" @pip="togglePip" @next="playNext" @regions="placeRegions" />
      <WatchTiles v-if="showTiles && !compactPlayer" :layout="watchLayout" :now-line="nowLine" :now-what="nowWhat" :now-state="nowState" :card="playingCard" :playing="playingInfo" :tags="tags.aisles" :now="now" :queue="nowInfo.queue"
                  :votes="votes" :quick="quickComment" @quick="quickComment = $event" @credit="openVotesCredit" :pip="pipState" @pip="togglePip" :bar-folded="barFolded" @fold-bar="toggleBar"
                  :encouraged="nowInfo.channelHandle || nowInfo.channelName ? creatorEncouraged : null" @encourage="encourageMenu"
                  @update:layout="setWatchLayout" @regions="placeRegions" @open="openPlayingChannel" @open-handle="openHandle"
                  @toggle-tag="toggleIn" @new-tag="newTagFor" @show-tag="(id: string) => { showPage('creators'); showTag(id) }"
                  @show-topic="(term: string) => { showPage('creators'); showTopic(term) }" />
    </div>
  </div>
</template>

<style scoped>
.gem-yt { display: flex; flex-direction: column; height: 100%; min-height: 0; }
/* 0.16.1: the sidebar makes a widget as tall as its content: GEM YT fills what it's given (the page, the tiles), so it
   takes a height of its own there (else the frame was 0 px tall: no page, no video) */
.gem-yt.in-sidebar { height: max(380px, 100vh); }   /* 0.20.0: as tall as the sidebar lets it (it shrinks to the place's maximum) */
/* 0.18.0: the toolbar: the strip only; the page's frame 1 px, out of view (it plays on: its sound) */
.gem-yt.in-toolbar { height: 100%; }
.gem-yt.in-toolbar > :not(.tb-strip):not(.frame) { display: none !important; }
.gem-yt.in-toolbar > .frame { position: absolute !important; left: 0; top: 0; width: 1px !important; height: 1px !important; overflow: hidden; opacity: 0; pointer-events: none; }
/* The status line (Standard mode) and the page's frame */
.status { font-size: 12px; padding: 2px 6px; opacity: 0.8; flex: 0 0 auto; }
.frame { flex: 1 1 auto; min-height: 0; position: relative; }
/* 0.4.0: a GEM part's page; the page switch */
.page { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; }
.page > * { flex: 1 1 auto; min-height: 0; }
.page > .note { flex: 0 0 auto; }
.page > .ribbon { flex: 0 0 auto; }
.note { display: grid; gap: 10px; justify-items: center; max-width: 420px; margin: 18% auto 0; text-align: center; }
.note p { margin: 0; }
</style>

<style skin>
/* 0.25.0 / 0.26.0 (2026-12-04; GEM Shell's claude/gem-yt-conversion-design.md): GEM YT's look, its default skin. Its
   colours are the theme's, accent included (they were written for a dark page with YouTube's red); the "YouTube" skin
   (skins/youtube.skin.css) has YouTube's own. Its text buttons, lists and fields are GEM Shell's controls.
   0.25.0, the bar: Standard mode's page moves and chips, GEM YT mode's groups and page tabs, the small buttons, the
   scan chip. 0.26.0, the pages: Creators' tiles (quiet: dusty; inactive: a ghost; a banner loading: a shimmer), the
   Feed's and a channel's videos, Discover's cards, a channel's head, the ribbon and its plaque (its frame, glass and
   plate; its tiers' metals are the plaque's own drawing), the plaque's word in DejaVu Sans Bold. 0.28.0, the player:
   the watch page's tiles (their tabs, buttons, fold tabs, folded strips, bodies), the Channel part, the compact player,
   the toolbar's strip and panel. The strip's text is the theme's (it sits on GEM Shell's toolbar); the splitters' line,
   the video's handle and the likes' share are drawn by the parts on these colours. */
@font-face {
    font-family: "DejaVu Sans";
    src: url(skin-assets/DejaVuSans-Bold.ttf) format("truetype");
    font-weight: 700 900;
    -gem-license: "Bitstream Vera License (DejaVu)";
    -gem-license-url: "https://dejavu-fonts.github.io/License.html";
}

@colours yt "GEM YT" {
    text "Text": theme(fg);
    muted "Quiet text": theme(muted);
    surface "Pages": fill theme(bg);
    card "Tiles and cards": fill theme(surface1);
    chip "Chips and buttons": fill theme(surface2);
    media "Behind pictures": fill theme(surface3);
    line "Lines": decor theme(border);
    accent "Accent": control theme(accent);
    on-accent "On the accent": theme(onAccent);
    danger "Delete": theme(danger);
    flag "Flags (New, Overdue)": #c2410c;
    live "Live": #cc0000;
    gem "Hidden gems": theme(info);
    on-picture "Text on pictures": #ffffff;
    shade "Shade on pictures": #000000;
}

/* The bar */
@slot bar "The bar";
@slot group "Bar groups (Page, Tag, Show…)";
@slot group-label "Bar group labels";
@slot seg "Back, forward, reload, home";
@slot seg-button "Back, forward, reload, home: a button";
@slot chip "Chips (sound, shield, Tiles…)" states(on "On", off "Off", mode "Switches to GEM YT");
@slot page-tab "Pages (Feed, Creators, Discover)";
@slot icon-button "Small buttons";
@slot danger-button "Delete a tag";
@slot scan "Scanning your channels";
/* The pages */
@slot page "A page";
@slot note "A problem, or Reading…";
@slot tile "Creators: a tile" states(quiet "Quiet (no video lately)", inactive "Inactive (two years and more)");
@slot banner "Creators: a banner" states(loading "Loading");
@slot flag "Creators: a flag (New, Quiet…)";
@slot avatar "Avatars";
@slot tag-chip "Your tags on a channel";
@slot topic-chip "A channel's topics";
@slot add-chip "Tag a channel (＋)";
@slot card "Discover: a card";
@slot video-card "A video's card";
@slot video "Discover: a video";
@slot mini-thumb "Discover: a video's picture";
@slot thumb "A video's picture" states(loading "Loading");
@slot badge "A video's length, or LIVE" states(live "Live");
@slot video-title "A video's title";
@slot channel-link "A video's channel";
@slot more "Show all, More videos";
@slot channel-head "A channel: its head";
@slot shade "A channel: the shade on its banner";
@slot back-button "A channel: back";
@slot banner-chip "A channel: its flag and tags" states(flag "Its flag");
@slot banner-button "A channel: Its page";
@slot sort "A channel: the order of its videos";
@slot ribbon "The ribbon" states(image "A banner or your picture");
@slot plaque "The plaque" states(gold "Gold", diamond "Diamond", ruby "Ruby", opal "Opal");
@slot plaque-plate "The plaque's plate";
@slot plaque-word "The plaque's word";
@slot credit "The banner's creator";
@slot ribbon-button "The ribbon's menu (⋯)";
/* The player */
@slot watch "The watch page (behind tiles)";
@slot tile-tab "A tile's tabs" states(alone "Alone in its tile");
@slot count "The queue's count";
@slot votes "Likes and dislikes";
@slot head-button "Tile buttons (💬 ⧉ ▴ ⏭ ⤢)" states(on "On");
@slot fold "Fold a panel (︿ ﹀)";
@slot fold-tab "A side panel's fold tab";
@slot tile-body "A tile's body";
@slot strip "A folded panel";
@slot channel-name "The playing channel's name";
@slot encourage "Encourage (💛)" states(on "On");
@slot toolbar-button "In the toolbar: buttons" states(on "On");
@slot toolbar-panel "In the toolbar: the panel";
@slot panel-frame "In the toolbar: the panel's frame";
@slot panel-button "The panel's buttons (☰ ▣ ✕)";

/* 0.29.0: how YouTube's page looks (GEM YT reads the skin's choice: use/tiles.ts pageLook): fit the theme (its scheme,
   and its parts recoloured in the tiles), or YouTube's own colours, dark or light */
@variant page "YouTube's page": themed "Fit the theme", dark "YouTube dark", light "YouTube light";

@keyframes yt-shimmer { from { background-position: 100% 0%; } to { background-position: 0% 0%; } }
/* 0.30.0: quiet motion: cards and tiles come in (GEM Shell's :arrived, by their keys: a video, a channel shown for the
   first time); a picture fades in when it comes (:changed on its address) */
@keyframes yt-arrive { from { opacity: 0%; translate: 0 4px; } to { opacity: 100%; translate: 0 0; } }
@keyframes yt-picture { from { opacity: 35%; } to { opacity: 100%; } }

bar { color: var(--my-text); }
group { border: 1px solid mix(var(--my-line) 70%, transparent); border-radius: 8px; background-color: mix(var(--my-text) 3%, transparent); }
group-label { color: var(--my-muted); }
seg { border: 1px solid mix(var(--my-line) 80%, transparent); border-radius: 8px; background-color: var(--my-chip); }
seg-button { color: var(--my-text); }
seg-button:hover { background-color: mix(var(--my-text) 8%, transparent); }
seg-button:active { background-color: mix(var(--my-text) 14%, transparent); }
chip { color: var(--my-text); border: 1px solid mix(var(--my-line) 80%, transparent); border-radius: 14px; background-color: var(--my-chip); }
chip:hover { border-color: var(--my-line); background-color: mix(var(--my-text) 6%, var(--my-chip)); }
chip:on { border-color: mix(var(--my-accent) 70%, transparent); background-color: mix(var(--my-accent) 28%, var(--my-chip)); }
chip:mode { border-color: mix(var(--my-accent) 45%, transparent); }
chip:off { opacity: 60%; }
page-tab { color: var(--my-text); border: 1px solid mix(var(--my-line) 80%, transparent); border-radius: 6px; background-color: var(--my-chip); }
page-tab:hover { border-color: var(--my-line); background-color: mix(var(--my-text) 6%, var(--my-chip)); }
page-tab:selected { border-color: var(--my-accent); background-color: mix(var(--my-accent) 30%, var(--my-chip)); }
icon-button { color: var(--my-text); border: 1px solid mix(var(--my-line) 80%, transparent); border-radius: 6px; background-color: var(--my-chip); }
icon-button:hover { border-color: var(--my-line); background-color: mix(var(--my-text) 6%, var(--my-chip)); }
icon-button:disabled { opacity: 45%; }
danger-button { color: var(--my-danger); border: 1px solid mix(var(--my-danger) 55%, transparent); border-radius: 6px; background-color: var(--my-chip); }
danger-button:hover { background-color: mix(var(--my-danger) 14%, var(--my-chip)); }
scan { color: var(--my-muted); border: 1px solid mix(var(--my-line) 80%, transparent); border-radius: 12px; }

page { color: var(--my-text); background-color: var(--my-surface); }
note { color: var(--my-muted); }

tile { border: 1px solid mix(var(--my-text) 10%, transparent); border-radius: 10px; background-color: var(--my-card); transition: border-color 120ms; }
tile:hover { border-color: mix(var(--my-accent) 70%, transparent); }
tile:focus-visible { border-color: mix(var(--my-accent) 70%, transparent); box-shadow: 0px 0px 0px 2px mix(var(--my-accent) 45%, transparent); }
tile:quiet::after { content: ""; inset: 0px; z-index: 1; border-radius: 10px;
    background-image: radial-gradient(circle at 18% 30%, #d8c9a83a 0px 1px, transparent 1.6px) 0px 0px / 23px 19px,
        radial-gradient(circle at 70% 60%, #d8c9a82e 0px 1px, transparent 1.5px) 0px 0px / 31px 27px,
        radial-gradient(circle at 40% 80%, #d8c9a824 0px 0.8px, transparent 1.3px) 0px 0px / 17px 13px,
        linear-gradient(160deg, #c9b89a14, #00000000 40%, #c9b89a1c); }
tile:inactive { border-style: dashed; border-color: mix(var(--my-text) 33%, transparent); background-color: mix(var(--my-card) 40%, transparent); }
banner { background-color: var(--my-media);
    background-image: linear-gradient(120deg, mix(var(--my-accent) 20%, var(--my-media)), var(--my-media) 55%, mix(var(--my-text) 6%, var(--my-media))); }
banner:inactive { background-image: radial-gradient(ellipse at 50% 100%, mix(var(--my-text) 20%, transparent), transparent 70%), linear-gradient(mix(var(--my-text) 10%, var(--my-card)), var(--my-card)); }
banner:loading { background-image: linear-gradient(100deg, mix(var(--my-text) 4%, var(--my-card)) 30%, mix(var(--my-text) 10%, var(--my-card)) 50%, mix(var(--my-text) 4%, var(--my-card)) 70%) 0% 0% / 300% 100%;
    animation: yt-shimmer 1400ms linear infinite; }
flag { color: #ffffff; border-radius: 4px; background-color: mix(var(--my-flag) 80%, transparent); }
flag:quiet { color: var(--my-text); background-color: mix(var(--my-muted) 35%, var(--my-card)); }
avatar { color: var(--my-muted); border-radius: 50%; background-color: var(--my-media); }
tag-chip { color: var(--my-text); border: 1px solid mix(var(--my-accent) 60%, transparent); border-radius: 9px; background-color: mix(var(--my-accent) 28%, transparent); }
tag-chip:hover { border-color: var(--my-accent); }
topic-chip { color: var(--my-muted); border: 1px solid mix(var(--my-text) 16%, transparent); border-radius: 9px; background-color: mix(var(--my-text) 5%, transparent); }
topic-chip:hover { border-color: mix(var(--my-text) 40%, transparent); }
add-chip { color: var(--my-muted); border: 1px dashed mix(var(--my-text) 16%, transparent); border-radius: 9px; background-color: mix(var(--my-text) 5%, transparent); }
add-chip:hover { border-color: mix(var(--my-text) 40%, transparent); }

card { border: 1px solid mix(var(--my-text) 10%, transparent); border-radius: 10px; background-color: var(--my-card); }
mini-thumb { border-radius: 5px; background-color: var(--my-media); }
mini-thumb:hover { outline: 2px solid mix(var(--my-accent) 70%, transparent); }
thumb { border-radius: 10px; background-color: var(--my-media); }
thumb:hover { outline: 2px solid mix(var(--my-accent) 70%, transparent); }
thumb:loading { background-image: linear-gradient(100deg, mix(var(--my-text) 4%, var(--my-card)) 30%, mix(var(--my-text) 10%, var(--my-card)) 50%, mix(var(--my-text) 4%, var(--my-card)) 70%) 0% 0% / 300% 100%;
    animation: yt-shimmer 1400ms linear infinite; }
badge { color: var(--my-on-picture); border-radius: 4px; background-color: mix(var(--my-shade) 80%, transparent); }
badge:live { background-color: var(--my-live); }
video-title { color: var(--my-text); }
channel-link { color: var(--my-muted); }
channel-link:hover { color: var(--my-text); text-decoration: underline; }
more { color: var(--my-text); border: 1px solid var(--my-line); border-radius: 14px; background-color: var(--my-card); }
more:hover { border-color: var(--my-accent); }
more:disabled { opacity: 60%; }

channel-head { border-radius: 10px; background-color: var(--my-card); }
shade { color: var(--my-on-picture);
    background-image: linear-gradient(90deg, mix(var(--my-shade) 72%, transparent), mix(var(--my-shade) 40%, transparent) 55%, mix(var(--my-shade) 20%, transparent)); }
back-button { color: var(--my-on-picture); border: 1px solid mix(var(--my-on-picture) 25%, transparent); border-radius: 50%; background-color: mix(var(--my-shade) 40%, transparent); }
back-button:hover { border-color: mix(var(--my-on-picture) 67%, transparent); }
banner-chip { color: var(--my-on-picture); border: 1px solid mix(var(--my-on-picture) 25%, transparent); border-radius: 9px; background-color: mix(var(--my-shade) 35%, transparent); }
banner-chip:flag { color: mix(var(--my-flag) 35%, #ffffff); border-color: mix(var(--my-flag) 60%, #ffffff); }
banner-button { color: var(--my-on-picture); border: 1px solid mix(var(--my-on-picture) 25%, transparent); border-radius: 14px; background-color: mix(var(--my-shade) 40%, transparent); }
banner-button:hover { border-color: mix(var(--my-on-picture) 67%, transparent); }
sort { color: var(--my-text); border: 1px solid mix(var(--my-line) 80%, transparent); border-radius: 13px; background-color: var(--my-chip); }
sort:hover { border-color: var(--my-accent); }
sort:selected { color: var(--my-on-accent); border-color: var(--my-accent); background-color: var(--my-accent); }

ribbon { border-radius: 10px; background-color: var(--my-card); box-shadow: inset 0px 0px 0px 1px mix(var(--my-text) 8%, transparent);
    background-image: radial-gradient(ellipse 60% 140% at 85% 0%, mix(var(--my-accent) 45%, transparent), transparent 70%),
        radial-gradient(ellipse 40% 120% at 30% 100%, mix(var(--my-accent) 25%, transparent), transparent 70%),
        repeating-linear-gradient(120deg, mix(var(--my-text) 2%, transparent) 0px 2px, transparent 2px 14px); }
ribbon:image::before { content: ""; inset: 0px; z-index: 0;
    background-image: linear-gradient(90deg, mix(var(--my-shade) 65%, transparent), mix(var(--my-shade) 25%, transparent) 45%, transparent 70%, mix(var(--my-shade) 35%, transparent)); }
plaque { border-radius: 4px; background-image: linear-gradient(150deg, #34343a, #101013 45%, #1d1d22);
    box-shadow: 0px 10px 16px -6px #000000dd, 0px 0px 0px 1px #000000, inset 0px 1px 0px #ffffff26, inset 0px -1px 0px #00000099; }
plaque::after { content: ""; inset: 4px; border-radius: 2px;
    background-image: linear-gradient(115deg, #ffffff00 30%, #ffffff1c 38%, #ffffff00 47%, #ffffff00 70%, #ffffff10 76%, #ffffff00 82%);
    box-shadow: inset 0px 0px 0px 1px #ffffff14, inset 0px 3px 8px #000000cc; }
plaque-plate { border-radius: 2px; background-image: radial-gradient(ellipse at 50% 0%, #26262b, #0b0b0d 75%); }
plaque-word { font-family: "DejaVu Sans"; }
credit { color: mix(var(--my-on-picture) 85%, transparent); border-radius: 4px; background-color: mix(var(--my-shade) 55%, transparent); }
ribbon-button { color: var(--my-on-picture); border: 1px solid mix(var(--my-on-picture) 19%, transparent); border-radius: 6px; background-color: mix(var(--my-shade) 55%, transparent); }
ribbon-button:hover { border-color: mix(var(--my-on-picture) 40%, transparent); background-color: mix(var(--my-shade) 70%, transparent); }

watch { color: var(--my-text); background-color: var(--my-surface); }
tile-tab { color: var(--my-muted); border-radius: 6px 6px 0px 0px; }
tile-tab:hover { color: var(--my-text); }
tile-tab:selected { color: var(--my-text); background-color: var(--my-card); box-shadow: inset 0px -2px 0px var(--my-accent); }
tile-tab:alone { color: var(--my-text); background-color: #00000000; box-shadow: inset 0px 0px 0px #00000000; }
count { color: var(--my-on-accent); border-radius: 8px; background-color: var(--my-accent); }
votes { color: var(--my-text); border: 1px solid var(--my-line); border-radius: 11px; background-color: var(--my-card); }
votes:hover { border-color: var(--my-accent); }
head-button { color: var(--my-text); border: 1px solid var(--my-line); border-radius: 12px; background-color: var(--my-card); }
head-button:hover { border-color: var(--my-accent); }
head-button:on { color: var(--my-on-accent); border-color: var(--my-accent); background-color: var(--my-accent); }
fold { color: var(--my-muted); border-radius: 5px; }
fold:hover { color: var(--my-text); background-color: var(--my-card); }
fold-tab { color: var(--my-muted); border-color: var(--my-line); background-color: var(--my-card); }
fold-tab:hover { color: var(--my-on-accent); border-color: var(--my-accent); background-color: var(--my-accent); }
tile-body { border-radius: 0px 0px 8px 8px; background-color: var(--my-card); }
strip { color: var(--my-muted); border: 1px solid var(--my-line); border-radius: 8px; }
strip:hover { color: var(--my-text); background-color: var(--my-card); }
channel-name { color: var(--my-text); }
channel-name:hover { text-decoration: underline; }
encourage { color: mix(#e8b33a 65%, var(--my-text)); border: 1px solid mix(#e8b33a 45%, transparent); border-radius: 9px; }
encourage:on { color: #1a1408; border-color: #e8b33a; background-image: linear-gradient(135deg, #ffe9a3, #d4a73a); }
toolbar-button { border-radius: 6px; }
toolbar-button:hover { background-color: mix(theme(fg) 8%, transparent); }
toolbar-button:disabled { opacity: 35%; }
toolbar-button:on { color: var(--my-on-accent); background-color: var(--my-accent); }
toolbar-button:on:hover { background-color: var(--my-accent); }
toolbar-panel { color: var(--my-text); background-color: var(--my-surface); }
panel-frame { border: 1px solid mix(var(--my-line) 80%, transparent); border-radius: 10px; background-color: var(--my-surface); box-shadow: 0 8px 24px #00000073; }

/* 0.30.0: motion */
video-card:arrived { animation: yt-arrive 240ms ease-out; }
tile:arrived { animation: yt-arrive 240ms ease-out; }
card:arrived { animation: yt-arrive 240ms ease-out; }
thumb:changed { animation: yt-picture 260ms ease-out; }
mini-thumb:changed { animation: yt-picture 260ms ease-out; }
banner:changed { animation: yt-picture 320ms ease-out; }
avatar:changed { animation: yt-picture 260ms ease-out; }
panel-button { color: var(--my-text); border-radius: 6px; }
panel-button:hover { background-color: mix(var(--my-text) 8%, transparent); }
</style>
