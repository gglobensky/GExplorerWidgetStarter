<script setup lang="ts">
// widgets/media-library/Widget.vue — GEM Video Club
//
// The widget's frame: navigation (shelves / showroom, search, genres, back and home), the opened
// title, and the player. The library's work lives in composables sharing one context
// (context.ts): useLibraryScan (folders and scans), useCovers (artwork), useMetadataEdits (the
// user's edits), useTmdbMatching (optional TMDB metadata), usePreviewMedia (scene stills and the
// preview stream), useWatchProgress (Resume, Continue watching, watched marks).
import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useGemContext, type MediaImage, type VideoHandle, type WidgetMenuItemMessage, type WidgetSdk } from 'gexplorer/widgets'
import { narrowClasses } from '../../shared/library-ui/narrow'
import type { MovieItem } from './movie-types'
import LibraryDetail from './LibraryDetail.vue'
import ClubShelf from './ClubShelf.vue'
import { boxDirectionOf, moveBoxFocus, useBoxFlight } from '@shared/library-ui'
import { createLibraryContext, errorText, trace, type DetailMode, type DisplayMode, type LibraryMode } from './context'
import { flattenLibraryExtras, nextEpisode, shelvesFor, SORT_MODES, type SortMode } from './media'
import PlayerOverlay from './PlayerOverlay.vue'
import { videoMime } from './scanner'
import SettingsMenu from './SettingsMenu.vue'
import NeonSign from './NeonSign.vue'
import StoreFloor from './StoreFloor.vue'
import EmptyClub from './EmptyClub.vue'
import { TMDB_SECRET_HOSTS, tmdbReviewsUrl } from './tmdb'
import { useCovers, type CoverPreference } from './useCovers'
import { sourceLabel, useLibraryScan } from './useLibraryScan'
import { useMetadataEdits } from './useMetadataEdits'
import { usePreviewMedia } from './usePreviewMedia'
import { useTmdbMatching } from './useTmdbMatching'
import { useWatchProgress } from './useWatchProgress'
import { useBackgroundPlayback } from './useBackgroundPlayback'
import { useParkedPlayback, type BackgroundMode } from './useParkedPlayback'

type MediaLibraryConfig = {
  data?: { selectedId?: string; sources?: string[]; customCovers?: Record<string,CoverPreference> }
  /** libraryMode / detailMode: before displayMode (2026-10-25), read once to pick it. */
  view?: { atmosphere?: boolean; displayMode?: DisplayMode; sortMode?: SortMode; backgroundSound?: boolean; background?: BackgroundMode; libraryMode?: string; detailMode?: string }
}
const props = defineProps<{
  sourceId?: string
  config?: MediaLibraryConfig
  placement?: { context: 'grid' | 'sidebar' | 'toolbar' | 'embedded'; size?: { width?: number; height?: number } }
}>()
const emit = defineEmits<{ (e:'event', value:{ type:string; payload:unknown }):void }>()
const sdk = inject<WidgetSdk>('widgetSdk')
// GEM Shell's sweep (2026-12-05): the place and the narrow layouts from GEM Shell's context (were placement.context and
// container queries; library-ui's narrow.ts)
const gem = useGemContext()

const ctx = createLibraryContext(sdk, props.sourceId ?? 'default', props.config?.data?.sources ?? [])
const covers = useCovers(ctx)
const edits = useMetadataEdits(ctx)
const tmdb = useTmdbMatching(ctx, covers, edits)
const previews = usePreviewMedia(ctx)
const scan = useLibraryScan(ctx, covers, edits, tmdb)
const watchProgress = useWatchProgress(ctx)
const notePosition = (item: MovieItem, positionMs: number, durationMs: number, final: boolean) => watchProgress.note(item, positionMs, durationMs, final)
const background = useBackgroundPlayback(ctx, notePosition)
const { items:scannedMovies, sources, life } = ctx

/** Preparing playback longer than this is abandoned (the overlay never traps the user). */
const PLAY_START_TIMEOUT_MS = 15000

/** Shelves at the head of the showroom aisle (their own items, in their own order). */
const FEATURED_SHELVES = ['continue','recent','collections']

function displayModeOf(view: MediaLibraryConfig['view']): DisplayMode {
  if (view?.displayMode === 'video-club' || view?.displayMode === 'classic') return view.displayMode
  return view?.libraryMode === 'shelf' && view?.detailMode === 'classic' ? 'classic' : 'video-club'
}

function sortModeOf(view: MediaLibraryConfig['view']): SortMode {
  return SORT_MODES.some(mode => mode.id === view?.sortMode) ? view!.sortMode! : 'title'
}

const query = ref('')
const selectedId = ref(props.config?.data?.selectedId || '')
const displayMode = life?.persistRef<DisplayMode>('media-library.display-mode', displayModeOf(props.config?.view))
  ?? ref<DisplayMode>(displayModeOf(props.config?.view))
const sortMode = life?.persistRef<SortMode>('media-library.sort-mode', sortModeOf(props.config?.view))
  ?? ref<SortMode>(sortModeOf(props.config?.view))
const libraryMode = computed<LibraryMode>(() => displayMode.value === 'classic' ? 'shelf' : 'store')
const detailMode = computed<DetailMode>(() => displayMode.value === 'classic' ? 'classic' : 'movie-store')
const searchInput = ref<HTMLInputElement | null>(null)
const genreJump = ref('')
const shelfFocusId = ref<string | null>(null)
const storeShelfId = ref<string | null>(null)
const storeShelfHistory = ref<string[]>([])
const openId = ref<string | null>(null)
/** 0.14.0: the widget's surface, for library-ui's box flight (a case slides off the shelf into the open page). */
const surface = ref<HTMLElement | null>(null)
const { notePick } = useBoxFlight(surface, openId, { shelves: '.media-library-browse' })
const flipped = ref(false)
const activePreview = ref<number | null>(null)
const browse = ref<HTMLElement | null>(null)
const player = ref<{ item:MovieItem; url:string; mimeType?:string; startAt:number; autoplay:boolean; handle?:VideoHandle | null } | null>(null)
const playerView = ref<InstanceType<typeof PlayerOverlay> | null>(null)
/**
 * While the library is off screen: 'sound' (default), 'picture' (the tray card shows the video: GEM
 * Shell's video rack only) or 'off'. Saved as `view.background`; 0.6 and older saved `backgroundSound`.
 */
const backgroundMode = computed<BackgroundMode>(() => {
  const view = props.config?.view
  const mode = view?.background ?? (view?.backgroundSound === false ? 'off' : 'sound')
  return mode === 'picture' && !sdk?.video ? 'sound' : mode
})
/** The sound goes on while the library is off screen. */
const keepPlaying = computed(() => backgroundMode.value !== 'off')
/**
 * GEM Shell's video rack (sdk.video()): the movie plays in a <video> the shell owns, parked (still
 * playing) while the library is off screen. Older shells: `background`'s muted twin.
 */
const parked = useParkedPlayback(ctx, notePosition, () => backgroundMode.value)
/** The player's <video> now (the background sound follows it). */
let playerVideo: HTMLVideoElement | null = null
const playerLoading = ref(false)
/** "Opening <title>…" while the file is checked, before the player opens (2026-10-26). */
const preparingTitle = ref<string | null>(null)
const coverFocusDraft = ref<{ item:MovieItem; image:MediaImage } | null>(null)
let playRevision = 0

const scansRealFolders = computed(() => sources.value.length > 0 && !!sdk?.openListing)
const libraryItems = computed(() => scansRealFolders.value ? scannedMovies.value.map(watchProgress.apply) : [])
const shelves = computed(() => shelvesFor(libraryItems.value, query.value, sortMode.value))
const genres = computed(() => Array.from(new Set(libraryItems.value.map(item => item.primaryGenre))).sort())
const completeShelves = computed(() => shelvesFor(libraryItems.value, '', sortMode.value))
const genreShelves = computed(() => completeShelves.value.filter(shelf => genres.value.includes(shelf.title)))
const featuredShelves = computed(() => completeShelves.value.filter(shelf => FEATURED_SHELVES.includes(shelf.id)))
const storeFocusedShelf = computed(() => query.value.trim()
  ? shelves.value[0] ?? null
  : completeShelves.value.find(shelf => shelf.id === storeShelfId.value) ?? null)
const canNavigateBack = computed(() => !!query.value.trim()
  || (libraryMode.value === 'store' ? !!storeShelfId.value : !!shelfFocusId.value))
const openItem = computed(() => libraryItems.value.find(item => item.id === openId.value) ?? null)
const playerNext = computed(() => player.value ? nextEpisode(libraryItems.value, player.value.item) : undefined)
const openPreviewFrames = computed(() => openItem.value?.path ? previews.frames.value[openItem.value.path] : undefined)
const tmdbPanel = computed(() => ({
  available:!!sdk?.secrets,
  secretSet:tmdb.secret.value.set,
  secretHint:tmdb.secret.value.hint,
  hosts:tmdb.secret.value.hosts ?? TMDB_SECRET_HOSTS,
  busy:tmdb.secretBusy.value,
  state:tmdb.state.value,
  progress:tmdb.progress.value,
  message:tmdb.message.value,
  canMatch:tmdb.canMatch(),
}))

/**
 * The one line that says what the library is doing (2026-10-26): reading the folders, reading
 * movie details, matching with TMDB, importing artwork, one after the other, "n of total".
 */
const activity = computed<{ text:string; ratio:number | null } | null>(() => {
  const count = (value: number) => value.toLocaleString()
  const step = (label: string, done: number, total: number) => ({ text:`${label} ${count(done)} of ${count(total)}`, ratio:total ? Math.min(1, done / total) : null })
  const scanning = scan.progress.value
  if (scan.state.value === 'scanning' && scanning) {
    return scanning.phase === 'metadata' && scanning.total
      ? step('Reading movie details', scanning.videos, scanning.total)
      : { text:`Searching ${sourceLabel(scanning.current)} · ${count(scanning.videos)} found`, ratio:null }
  }
  const matching = tmdb.progress.value
  if (tmdb.state.value === 'matching') return matching ? step('Matching with TMDB', matching.completed, matching.total) : { text:'Matching with TMDB…', ratio:null }
  const artwork = covers.tmdbArtworkProgress.value ?? covers.artworkProgress.value
  if (artwork) return step(covers.tmdbArtworkProgress.value ? 'Importing TMDB artwork' : 'Preparing artwork', artwork.completed, artwork.total)
  return null
})

watch(() => props.config?.data?.sources, value => {
  const next = [...(value ?? [])]
  if (JSON.stringify(next) === JSON.stringify(sources.value)) return
  sources.value = next
  void scan.scan(true)
})
watch(scannedMovies, (list: MovieItem[]) => {
  if (list.length && !list.some(item => item.id === selectedId.value)) selectedId.value = list[0].id
})
watch(() => props.config?.view?.displayMode, value => { if (value) displayMode.value = displayModeOf(props.config?.view) })
watch(() => props.config?.view?.sortMode, value => { if (value) sortMode.value = sortModeOf(props.config?.view) })

/**
 * Saves this placement's data. Covers are not part of it any more (the 'custom-covers'
 * document holds them): an older copy left in the settings is dropped here.
 */
function saveConfig(data: MediaLibraryConfig['data'] = {}) {
  const { customCovers:_legacy, ...previous } = props.config?.data ?? {}
  emit('event', { type:'update:config', payload:{ ...props.config, data:{ ...previous, sources:sources.value, ...data } } })
}

/** Saves view settings of this placement (the host merges the patch). */
function saveView(patch: NonNullable<MediaLibraryConfig['view']>) {
  if (sdk?.setView) void sdk.setView(patch)
  else emit('event', { type:'update:config', payload:{ ...props.config, view:{ ...props.config?.view, ...patch } } })
}

// ── Navigation ──────────────────────────────────────────────────────────────

async function scrollBrowseTop() {
  await nextTick()
  browse.value?.scrollTo({ top:0, behavior:'smooth' })
}

async function revealShelf(shelfId: string) {
  query.value = ''
  shelfFocusId.value = shelfId
  genreJump.value = genreShelves.value.some(shelf => shelf.id === shelfId) ? shelfId : ''
  await nextTick()
  browse.value?.querySelector<HTMLElement>(`[data-shelf-id="${shelfId}"]`)?.scrollIntoView({ behavior:'smooth', block:'start' })
}

async function focusStoreShelf(shelfId: string) {
  if (storeShelfId.value && storeShelfId.value !== shelfId) storeShelfHistory.value.push(storeShelfId.value)
  storeShelfId.value = shelfId
  genreJump.value = genreShelves.value.some(shelf => shelf.id === shelfId) ? shelfId : ''
  await scrollBrowseTop()
}

async function backFromStoreShelf() {
  storeShelfId.value = storeShelfHistory.value.pop() ?? null
  genreJump.value = storeShelfId.value && genreShelves.value.some(shelf => shelf.id === storeShelfId.value) ? storeShelfId.value : ''
  await scrollBrowseTop()
}

async function showStoreFloor() {
  storeShelfId.value = null
  storeShelfHistory.value = []
  genreJump.value = ''
  await scrollBrowseTop()
}

async function returnHome() {
  if (openId.value) closeDetail()
  query.value = ''
  genreJump.value = ''
  shelfFocusId.value = null
  if (libraryMode.value === 'store') await showStoreFloor()
  else await scrollBrowseTop()
}

async function navigateBack() {
  if (query.value.trim()) {
    query.value = ''
    await scrollBrowseTop()
  } else if (libraryMode.value === 'store' && storeShelfId.value) {
    await backFromStoreShelf()
  } else if (libraryMode.value === 'shelf' && shelfFocusId.value) {
    shelfFocusId.value = null
    genreJump.value = ''
    await scrollBrowseTop()
  }
}

async function jumpToGenre() {
  if (!genreJump.value) return
  query.value = ''
  if (libraryMode.value === 'store') {
    await focusStoreShelf(genreJump.value)
    return
  }
  shelfFocusId.value = genreJump.value
  await nextTick()
  browse.value?.querySelector<HTMLElement>(`[data-shelf-id="${genreJump.value}"]`)?.scrollIntoView({ behavior:'smooth', block:'start' })
}

// 0.18.0 (2026-12-04): the store's look is a GEM Shell skin (the <style skin> block below, library-ui's, and
// skins/*.skin.css): chosen on GEM Shell's Skins page and in Edit Layout, like any widget's. The Video Club's own skins
// (0.13.0 to 0.17: ⚙ ▸ Display ▸ Store, 'media-library-skins', a copy's view.skin) are gone.

function setDisplayMode(mode: DisplayMode) {
  displayMode.value = mode
  shelfFocusId.value = null
  storeShelfId.value = null
  storeShelfHistory.value = []
  genreJump.value = ''
  saveView({ displayMode:mode })
}

function setBackgroundMode(mode: BackgroundMode) {
  saveView({ background:mode, backgroundSound:mode !== 'off' })   // backgroundSound: read by 0.6 and older
}

function setSortMode(mode: SortMode) {
  sortMode.value = mode
  saveView({ sortMode:mode })
}

// ── The opened title ────────────────────────────────────────────────────────

function open(item: MovieItem) {
  if (item.targetShelfId) {
    if (libraryMode.value === 'store') void focusStoreShelf(item.targetShelfId)
    else void revealShelf(item.targetShelfId)
    return
  }
  selectedId.value = item.id
  openId.value = item.id
  flipped.value = false
  activePreview.value = null
  previews.resetStream()
  saveConfig({ selectedId:item.id })
  void covers.ensureOpenArtwork(item)
  void previews.ensureFrames(item)
  void previews.ensureStream(item, id => openItem.value?.id === id)
  previews.ensureExtraThumbs(item)
}

function closeDetail() {
  openId.value = null
  flipped.value = false
  activePreview.value = null
  previews.resetStream()
}

function directoryOf(path: string): string {
  const index = Math.max(path.lastIndexOf('\\'), path.lastIndexOf('/'))
  return index > 0 ? path.slice(0, index) : path
}

// The file itself, selected in a GExplorer pane (sdk.reveal: a click here is the user's own gesture).
function showMediaFile(item: MovieItem) {
  if (item.path) void sdk?.reveal?.(item.path)
}

/** GEM Shell lists the programs that open a file (sdk.ui().openWith, 2026-10-26): the button says "Open with…". */
const uiOpenWith = typeof sdk?.ui?.().openWith === 'function'

/** The file in another app: the shell's Open with list under the button, else (older shells) the default app. */
function openElsewhere(item: MovieItem, anchor?: HTMLElement) {
  if (!item.path) return
  const ui = sdk?.ui?.()
  if (ui?.openWith && anchor) void ui.openWith(item.path, anchor)
  else void sdk?.openPath?.(item.path)
}

function openTmdbReviews(item: MovieItem) {
  const url = tmdbReviewsUrl(item)
  if (url) void sdk?.openUrl?.(url, { title:`${item.title} reviews on TMDB` })
}

function updateTitle(value: string) {
  if (openItem.value) void edits.update([openItem.value], { title:value })
}

function updateSynopsis(value: string) {
  if (openItem.value) void edits.update([openItem.value], { synopsis:value })
}

function updateGenres(value: string[]) {
  if (openItem.value) void edits.updateGenres(openItem.value, value)
}

async function manageArtwork(item: MovieItem) {
  const ui = sdk?.ui?.()
  if (!item.path || !ui) return
  const result = await ui.messageBox({
    title:`Artwork for ${item.title}`,
    message:'Choose where this title’s artwork should come from.',
    detail:'A movie frame opens playback so you can seek to the exact image before saving it.',
    buttons:[
      { label:'Cancel', cancel:true },
      { label:item.tmdbPosterPath ? 'Use TMDB artwork' : 'Query TMDB', id:'tmdb' },
      { label:'Choose image', id:'image' },
      { label:'Choose movie frame', id:'frame', default:true },
    ],
  })
  if (result.button === 'image') await covers.chooseFile(item, directoryOf(item.path))
  else if (result.button === 'frame') {
    await play(item)
    ctx.snack('cover-frame', 'Seek to the frame you want, then choose “Use current frame as cover”.', 6500)
  } else if (result.button === 'tmdb') {
    if (item.tmdbPosterPath) await covers.useTmdbPoster(item)
    else {
      if (!tmdb.secret.value.set) await tmdb.promptSecret()
      if (tmdb.secret.value.set) await tmdb.matchOne(item, true)
    }
  }
}

// ── Player ──────────────────────────────────────────────────────────────────

let releasePlayerQuiet: (() => void) | null = null
/** Files the user chose to play anyway after a warning (this session). */
const playAnyway = new Set<string>()
/** The probe is a hint: past this, playback starts without it. */
const PROBE_TIMEOUT_MS = 8000

/**
 * Asks GEM Shell how the file can play here (sdk.mediaProbe): when its picture or sound can't be
 * decoded on this machine, offers the system's player instead. True: go on with the embedded player.
 */
async function checkPlayable(item: MovieItem): Promise<boolean> {
  const path = item.path
  if (!path || !sdk?.mediaProbe || playAnyway.has(path)) return true
  let timer: number | undefined
  const probe = await Promise.race([
    sdk.mediaProbe(path).catch(error => { trace('play: probe failed', errorText(error)); return null }),
    new Promise<null>(resolve => { timer = window.setTimeout(() => resolve(null), PROBE_TIMEOUT_MS) }),
  ])
  window.clearTimeout(timer)
  if (!probe) return true
  trace('play: probe', { verdict:probe.verdict, conversion:probe.conversion, decode:probe.decode, container:probe.container, video:probe.video?.codec, audio:probe.audio[0]?.codec })
  if (probe.verdict === 'direct') return true
  // Played through GEM Shell's video rack, the shell converts it while it plays (and says so itself)
  if (probe.conversion && parked.available) return true
  const ui = sdk.ui?.()
  if (!ui) return true
  preparingTitle.value = null   // the box asks now
  const pictureLost = probe.verdict === 'video' || probe.verdict === 'none'
  const result = await ui.messageBox({
    title:pictureLost ? `${item.title} can't play here` : `${item.title} may not play fully here`,
    message:probe.reasons.join(' ') || 'The embedded player can\'t decode this file.',
    detail:pictureLost
      ? 'Your default video player (PotPlayer, VLC...) can play it. GEM Shell will soon convert such videos itself.'
      : probe.verdict === 'audio'
        ? 'The picture plays without its sound here. Your default video player can play both.'
        : 'Your default video player can play it.',
    buttons:[
      { label:'Cancel', cancel:true },
      { label:'Play here anyway', id:'anyway' },
      ...(sdk.openPath ? [{ label:'Open in default app', id:'external', default:true }] : []),
    ],
  })
  if (result.button === 'external') { void sdk.openPath?.(path); return false }
  if (result.button === 'anyway') { playAnyway.add(path); return true }
  return false
}

/**
 * Plays a title, from where the user stopped unless `fromStart`. `startAt` (seconds) and `paused`:
 * the movie the library was playing when it left the screen.
 */
async function play(item: MovieItem, options: { fromStart?: boolean; startAt?: number; paused?: boolean; checked?: boolean } = {}) {
  emit('event', { type:'media-library:play', payload:{ id:item.id, title:item.title } })
  if (!item.path) {
    ctx.snack('sample', `${item.title} is sample media in this design milestone.`, 3500)
    return
  }
  if (!sdk?.mintStreamHttp) {
    void sdk?.openPath?.(item.path)
    return
  }
  if (!options.checked) {
    const revisionBefore = ++playRevision
    // The check can take a few seconds (GEM Shell reads the file the first time): said, so nothing looks frozen
    preparingTitle.value = item.title
    try {
      if (!await checkPlayable(item) || revisionBefore !== playRevision) return
    } finally {
      if (revisionBefore === playRevision || preparingTitle.value === item.title) preparingTitle.value = null
    }
  }
  const revision = ++playRevision
  trace('play: asking GEM Shell for a stream', { title:item.title, path:item.path, startAt:options.startAt })
  player.value?.handle?.element.pause()
  player.value = null
  playerLoading.value = true
  if (!releasePlayerQuiet) releasePlayerQuiet = sdk.ui?.().quietMode?.() ?? null
  let timer: number | undefined
  try {
    const stream = await Promise.race([
      sdk.mintStreamHttp(item.path, videoMime(item.mimeType ?? '')),
      new Promise<never>((_, reject) => { timer = window.setTimeout(() => reject(new Error('GEM Shell did not prepare the stream in time.')), PLAY_START_TIMEOUT_MS) }),
    ])
    if (revision !== playRevision) return   // closed (or another title started) meanwhile
    trace('play: stream ready', { mimeType:stream.mimeType })
    const startAt = options.startAt ?? (options.fromStart ? 0 : item.resumeSeconds ?? 0)
    const handle = parked.available ? parked.start(item, stream.url) : null
    player.value = { item, url:stream.url, mimeType:stream.mimeType, startAt, autoplay:!options.paused, handle }
  } catch (error) {
    if (revision !== playRevision) return
    if (parked.available) parked.release()
    else background.release()
    releasePlayerQuiet?.()
    releasePlayerQuiet = null
    ctx.snack('play', `Could not play ${item.title}: ${errorText(error)}`, 5000)
  } finally {
    window.clearTimeout(timer)
    if (revision === playRevision) playerLoading.value = false
  }
}

/** Closes the player. `keepSound`: the widget is leaving the screen (handOff decided about the sound). */
function closePlayer(keepSound = false) {
  if (!keepSound) {
    if (parked.available) parked.release()
    else background.release()
  }
  playerVideo = null
  void watchProgress.flush()
  playRevision += 1
  playerLoading.value = false
  cancelCoverFocus()
  player.value = null
  releasePlayerQuiet?.()
  releasePlayerQuiet = null
}

async function captureFrame(timeMs: number) {
  const item = player.value?.item
  if (!item?.path || !sdk?.mediaVideoFramesCreate || covers.coverBusy.value) return
  covers.coverBusy.value = true
  try {
    const result = await sdk.mediaVideoFramesCreate({ path:item.path, timesMs:[timeMs] }, { width:1280, fit:'contain', format:'jpeg', storage:'persistent' })
    const frame = result.frames[0]
    if (!frame?.image) throw new Error(frame?.message || frame?.error || 'The current frame could not be decoded.')
    coverFocusDraft.value = { item, image:frame.image }
  } catch (error) {
    ctx.snack('cover', `Could not capture this frame: ${errorText(error)}`, 6500)
  } finally {
    covers.coverBusy.value = false
  }
}

async function saveCoverFocus(focus: { x:number; y:number }) {
  const draft = coverFocusDraft.value
  if (!draft || covers.coverBusy.value) return
  covers.coverBusy.value = true
  try {
    await covers.replace(draft.item, draft.image, focus)
    coverFocusDraft.value = null
    ctx.snack('cover', `Current frame saved as the cover for ${draft.item.title}.`, 3500)
  } catch (error) {
    ctx.snack('cover', `Could not save this cover: ${errorText(error)}`, 6500)
  } finally {
    covers.coverBusy.value = false
  }
}

function cancelCoverFocus() {
  const draft = coverFocusDraft.value
  coverFocusDraft.value = null
  if (draft) covers.deleteAsset(draft.image.assetId)
}

function playerVideoChanged(element: HTMLVideoElement | null) {
  playerVideo = element
  if (parked.available) return   // the shell's video needs no twin
  if (element && player.value) background.follow(element, player.value.item, player.value.url, keepPlaying.value)
}

watch(backgroundMode, () => { if (parked.available) parked.syncJob() })
watch(keepPlaying, on => {
  if (parked.available) return
  if (!playerVideo || !player.value) return
  if (on) background.follow(playerVideo, player.value.item, player.value.url, true)
  else background.release()
})

function playerProgress(item: MovieItem, positionMs: number, durationMs: number, final: boolean) {
  watchProgress.note(item, positionMs, durationMs, final)
}

function playNextEpisode() {
  const next = playerNext.value
  if (next) void play(next)
}

function choosePlayerCover() {
  const item = player.value?.item
  if (item?.path) void covers.chooseFile(item, directoryOf(item.path))
}

// ── Settings ────────────────────────────────────────────────────────────────

/** Scans the folders again; connected to TMDB, the titles found since are matched too. */
async function scanAndMatch() {
  if (await scan.scan(true) && tmdb.secret.value.set) await tmdb.matchNew()
}

async function addSource() {
  if (!await scan.addSource()) return
  saveConfig()
  void scanAndMatch()
}

async function removeSource(path: string) {
  await scan.removeSource(path)
  saveConfig()
  void scan.scan(true)
}

// ── Menus and commands (entry.ts menuContexts / menus / commands) ───────────

function itemById(id: string): MovieItem | undefined {
  return flattenLibraryExtras(libraryItems.value).find(item => item.id === id)
}

/** Right-click on a case: the title's menu (its file is the subject: other widgets' actions work on it). */
function onCaseMenu(item: MovieItem, event: MouseEvent) {
  if (item.targetShelfId) return   // a series card leads to its shelf: nothing to act on
  selectedId.value = item.id
  void sdk?.ui?.().contextMenu(event, { context:'media.title', ref:item.id, selection:item.path ? [item.path] : [], widgetConfig:props.config })
}

/** Right-click elsewhere in the library: its own menu (scan, match, add a folder). */
function onLibraryMenu(event: MouseEvent) {
  event.preventDefault()
  void sdk?.ui?.().contextMenu(event, { context:'media.library', widgetConfig:props.config })
}

async function onMenuItem(m: WidgetMenuItemMessage) {
  const item = m.ref ? itemById(m.ref) : undefined
  switch (m.itemId) {
    case 'play': if (item) await play(item); break
    case 'play-from-start': if (item) await play(item, { fromStart:true }); break
    case 'details': if (item) open(item); break
    case 'show-file': if (item) showMediaFile(item); break
    case 'artwork': if (item) await manageArtwork(item); break
    case 'match':
      if (!item?.path) break
      if (!tmdb.secret.value.set) await tmdb.promptSecret()
      if (tmdb.secret.value.set) await tmdb.matchOne(item)
      break
    case 'watched': if (item) await watchProgress.setWatched([item], true); break
    case 'unwatched': if (item) await watchProgress.setWatched([item], false); break
    case 'scan': if (sources.value.length) await scanAndMatch(); break
    case 'match-all': await tmdb.matchAll(); break
    case 'add-folder': await addSource(); break
    default: console.warn('[Media Library] unknown menu item', m.itemId)
  }
}

/** One of entry.ts's commands (the host calls it while the library has the user's focus). */
function onCommand(id: string) {
  const target = openItem.value ?? libraryItems.value.find(item => item.id === selectedId.value)
  switch (id) {
    case 'find':
      searchInput.value?.focus()
      searchInput.value?.select()
      break
    case 'play': if (target && !player.value && !playerLoading.value) void play(target); break
    case 'flip': if (openItem.value && !player.value) flipped.value = !flipped.value; break
    case 'watched': if (target?.path) void watchProgress.setWatched([target], !target.watched); break
    case 'rescan': if (sources.value.length) void scanAndMatch(); break
    default: {
      // 0.15.0: the arrows. The key mapper gives them to the Video Club, so the player gets them from here: 10 s
      // back / forward while a movie plays (the video's own arrow keys don't reach it any more)
      const dir = boxDirectionOf(id)
      if (!dir) break
      if (player.value) {
        const video = surface.value?.querySelector<HTMLVideoElement>('video')
        if (video && (dir === 'left' || dir === 'right') && Number.isFinite(video.currentTime)) {
          video.currentTime = Math.max(0, Math.min(Number.isFinite(video.duration) ? video.duration : Infinity, video.currentTime + (dir === 'left' ? -10 : 10)))
        }
      } else if (!openItem.value) moveBoxFocus(browse.value, dir)
    }
  }
}

// ── Other widgets' menus: "Play in GEM Video Club" (entry.ts actions, 2026-10-26) ─────────────
// GEM Shell shows it on a video file in the GExplorer (and any widget showing files), also while the
// Video Club is off screen but placed somewhere: the shell brings it back, then delivers this.

const sameFile = (a: string, b: string) => a.replace(/\//g, '\\').toLowerCase() === b.replace(/\//g, '\\').toLowerCase()

/** A file the library doesn't hold (another folder, or the scan isn't loaded yet): a bare title. */
function itemForFile(path: string): MovieItem {
  const name = path.split(/[\\/]/).pop() || path
  return {
    id:`file:${path}`, title:name.replace(/\.[^.]+$/, '') || name, year:0, runtimeMinutes:0, rating:'', primaryGenre:'',
    genres:[], synopsis:'', artwork:{ src:'', x:0, y:0, mode:'placeholder' }, previews:[], addedRank:0, path,
  }
}

async function onWidgetAction(msg: { topic?: string; payload?: { actionId?: string; args?: { paths?: unknown[] } } }) {
  if (msg?.payload?.actionId !== 'play') return
  const path = (msg.payload.args?.paths ?? []).find((p): p is string => typeof p === 'string' && !!p.trim())
  if (!path) return
  trace('action: play from another widget', { path })
  preparingTitle.value = path.split(/[\\/]/).pop() || 'your video'
  let item = libraryItems.value.find(i => i.path && sameFile(i.path, path))
  if (!item && !libraryItems.value.length && sources.value.length) {
    // Just brought back: the library may still be loading
    await new Promise(resolve => setTimeout(resolve, 600))
    item = libraryItems.value.find(i => i.path && sameFile(i.path, path))
  }
  if (openId.value) closeDetail()
  try {
    await play(item ?? itemForFile(path))
  } finally {
    preparingTitle.value = null
  }
}

defineExpose({ onMenuItem, onCommand, onWidgetAction })

function keydown(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  if (coverFocusDraft.value) cancelCoverFocus()
  else if (player.value || playerLoading.value) closePlayer()
  else if (openId.value) closeDetail()
  else if (canNavigateBack.value) void navigateBack()
  else return   // nothing to close here: Escape goes on to the shell
  event.stopPropagation()
}

onMounted(async () => {
  await Promise.all([
    scan.loadSources(), scan.loadHistory(), covers.load(props.config?.data?.customCovers),
    tmdb.load(), edits.load(), tmdb.refreshSecret(), watchProgress.load(),
  ])
  reopenPlayer()
  void scan.scan()
})
/** The movie playing when the library left the screen. */
function reopenPlayer() {
  if (parked.available) {
    // Live: the shell's same video (still playing if it was held): shown again as it is
    const back = parked.takeBack()
    if (back?.live) {
      if (!releasePlayerQuiet) releasePlayerQuiet = sdk?.ui?.().quietMode?.() ?? null
      player.value = { item:back.item, url:back.url, startAt:0, autoplay:true, handle:back.handle }
    } else if (back?.item.path) {
      void play(back.item, { startAt:Math.max(0, back.positionMs / 1000 - 2), paused:true, checked:true })
    }
    return
  }
  // Older shells: its sound may have gone on meanwhile (live): the video starts where the sound is and takes it back.
  const back = background.takeBack()
  if (back?.item.path) void play(back.item, {
    startAt:back.live ? back.positionMs / 1000 + .3 : Math.max(0, back.positionMs / 1000 - 2),
    paused:!back.playing,
    checked:true,
  })
}

onBeforeUnmount(() => {
  ctx.nextRevision()
  const playing = player.value
  if (parked.available) {
    // Held: the shell parks the same video (its surface unmounts) and it plays on
    if (playing) parked.leave()
    closePlayer(!!playing)
    return
  }
  const snapshot = playerView.value?.snapshot() ?? null
  if (playing && snapshot) background.handOff(playing.item, playing.url, snapshot, keepPlaying.value)
  closePlayer(!!(playing && snapshot))
})
</script>

<template>
  <section
    ref="surface"
    class="media-library gem-library-surface"
    :class="[{ sidebar: gem.place === 'sidebar', atmosphere: config?.view?.atmosphere !== false }, narrowClasses(gem.box.width)]"
    aria-label="GEM Video Club"
    @keydown="keydown"
  >
    <i class="glu-wall" data-gem-skin="wall" aria-hidden="true"></i>
    <header class="media-library-topbar" data-gem-skin="bar">
      <nav class="media-library-navigation" aria-label="Library navigation">
        <button type="button" :disabled="!canNavigateBack" aria-label="Go back" v-gex-tooltip="'Back'" @click="navigateBack"><span aria-hidden="true">←</span></button>
        <button type="button" aria-label="Go to library home" v-gex-tooltip="'Home'" @click="returnHome"><span aria-hidden="true">⌂</span></button>
        <NeonSign class="media-library-brand-neon" />
      </nav>
      <div class="media-library-search" data-gem-skin="search" role="search"><span aria-hidden="true">⌕</span><input ref="searchInput" v-model="query" type="text" inputmode="search" enterkeyhint="search" autocomplete="off" :spellcheck="false" placeholder="Find a movie or genre" aria-label="Find a movie or genre" /><button v-if="query" type="button" aria-label="Clear search" @click="query = ''">×</button></div>
      <div class="media-library-tools">
        <label class="glu-picker" data-gem-skin="picker" v-gex-tooltip="libraryMode === 'store' ? 'Go to a rack' : 'Go to a shelf'">
          <span aria-hidden="true">▦</span>
          <select v-model="genreJump" aria-label="Jump to a genre" @change="jumpToGenre">
            <option value="">Genres</option>
            <option v-for="genre in genres" :key="genre" :value="genre.toLocaleLowerCase().split(' ').join('-')">{{ genre }}</option>
          </select>
        </label>
        <label class="glu-picker" data-gem-skin="picker" v-gex-tooltip="'Sort titles'">
          <span aria-hidden="true">⇅</span>
          <select :value="sortMode" aria-label="Sort titles" @change="setSortMode(($event.target as HTMLSelectElement).value as SortMode)">
            <option v-for="mode in SORT_MODES" :key="mode.id" :value="mode.id">{{ mode.label }}</option>
          </select>
        </label>
        <SettingsMenu
          :display-mode="displayMode"
          :background-mode="backgroundMode"
          :can-show-picture="parked.available"
          :sources="sources"
          :can-add-source="!!sdk?.ui"
          :can-scan="!!sdk?.openListing"
          :scan-state="scan.state.value"
          :scan-warnings="scan.warnings.value"
          :scan-truncated="scan.truncated.value"
          :scanned-count="scannedMovies.length"
          :artwork-progress="covers.artworkProgress.value"
          :tmdb-artwork-progress="covers.tmdbArtworkProgress.value"
          :tmdb="tmdbPanel"
          @display-mode="setDisplayMode"
          @background-mode="setBackgroundMode"
          @add-source="addSource"
          @remove-source="removeSource"
          @scan="scanAndMatch"
          @tmdb-connect="tmdb.promptSecret"
          @tmdb-forget="tmdb.forgetSecret"
          @tmdb-match="tmdb.matchAll()"
        />
      </div>
    </header>
    <div v-if="activity && libraryItems.length" class="media-library-activity" role="status" aria-live="polite">
      <span aria-hidden="true">◌</span><span>{{ activity.text }}</span>
      <i v-if="activity.ratio != null" :style="{ width:`${activity.ratio * 100}%` }" aria-hidden="true"></i>
    </div>

    <main ref="browse" class="media-library-browse" @wheel.stop @click.capture="notePick" @contextmenu="onLibraryMenu">
      <EmptyClub v-if="!sources.length" :can-add="!!sdk?.ui" @add-source="addSource" />
      <div v-else-if="scan.state.value === 'scanning' && !libraryItems.length" class="media-library-empty media-library-scanning"><span>◌</span><strong>Stocking the shelves</strong><p>{{ scan.progress.value?.phase === 'metadata' ? 'Reading movie details' : `Searching ${sourceLabel(scan.progress.value?.current || '')}` }} · {{ scan.progress.value?.videos ?? 0 }} found</p></div>
      <div v-else-if="!shelves.length" class="media-library-empty"><span>⌕</span><strong>{{ query ? 'No movie found' : scan.state.value === 'error' ? 'Could not scan the library' : 'No videos found' }}</strong><p>{{ query ? 'Try a title, year, or genre.' : scan.error.value || 'Add another folder or scan again.' }}</p><button v-if="query" type="button" @click="query = ''">Clear search</button><button v-else-if="sources.length" type="button" @click="scanAndMatch">Scan again</button></div>
      <StoreFloor
        v-else-if="libraryMode === 'store'"
        :shelves="genreShelves"
        :featured="featuredShelves"
        :sort="sortMode"
        :items="libraryItems"
        :active-shelf="storeFocusedShelf"
        :selected-id="selectedId"
        @select-shelf="focusStoreShelf"
        @open="open"
        @menu="onCaseMenu"
      />
      <ClubShelf
        v-else
        v-for="shelf in shelves"
        :key="shelf.id"
        :shelf-id="shelf.id"
        :title="shelf.title"
        :note="shelf.note"
        :items="shelf.items"
        :selected-id="selectedId"
        @open="open"
        @menu="onCaseMenu"
      />
    </main>

    <LibraryDetail
      v-if="openItem"
      :item="openItem"
      :detail-mode="detailMode"
      :flipped="flipped"
      :active-preview="activePreview"
      :preview-stream-url="previews.stream.value?.itemId === openItem.id ? previews.stream.value.url : null"
      :preview-image-srcs="openPreviewFrames?.images"
      :preview-frames-loading="openPreviewFrames?.loading"
      :preview-frames-message="openPreviewFrames?.message"
      :can-show-in-folder="!!sdk?.reveal"
      :extra-thumbs="previews.extraThumbs.value"
      :can-open-externally="!!sdk?.openPath || !!uiOpenWith"
      :open-with-choice="!!uiOpenWith"
      @close="closeDetail"
      @flip="flipped = !flipped"
      @preview="activePreview = $event"
      @play="play(openItem)"
      @play-from-start="play(openItem, { fromStart:true })"
      @play-extra="play"
      @show-in-folder="showMediaFile(openItem)"
      @open-external="anchor => openItem && openElsewhere(openItem, anchor)"
      @show-extra-in-folder="showMediaFile"
      @edit-artwork="manageArtwork(openItem)"
      @open-tmdb="openTmdbReviews(openItem)"
      @update-title="updateTitle"
      @update-synopsis="updateSynopsis"
      @update-genres="updateGenres"
    />

    <div v-if="preparingTitle && !playerLoading" class="media-library-preparing" role="status" aria-live="polite">
      <span aria-hidden="true">◌</span><strong>Opening {{ preparingTitle }}…</strong><small>GEM Shell is checking the file.</small>
    </div>

    <PlayerOverlay
      v-if="player || playerLoading"
      ref="playerView"
      :item="player?.item ?? null"
      :url="player?.url ?? null"
      :loading="playerLoading"
      :cover-busy="covers.coverBusy.value"
      :focus-image="coverFocusDraft?.image.url ?? null"
      :start-at="player?.startAt"
      :autoplay="player?.autoplay ?? true"
      :video-handle="player?.handle ?? null"
      :next-title="playerNext ? (playerNext.seriesTitle ? `${playerNext.seriesTitle} · ${playerNext.title}` : playerNext.title) : null"
      @close="closePlayer"
      @capture="captureFrame"
      @choose-image="choosePlayerCover"
      @focus-save="saveCoverFocus"
      @focus-cancel="cancelCoverFocus"
      @progress="playerProgress"
      @play-next="playNextEpisode"
      @video="playerVideoChanged"
    />
  </section>
</template>

<style src="./media-library.css"></style>

<style skin>
/* 0.18.0 (2026-12-04): the Video Club's store, Late show (a video store at night: a plum wall under pink light, walnut
   units, a confetti carpet, neon signs). The store's slots and shared paint are library-ui's (LibraryFloor.vue); here,
   its materials and patterns. The Game Shop's looks are offered too (the gem-store family). */
@look library-ui;

:root {
    --my-wall: #1f1528;
    --my-bar: #120b17;
    --my-floor: #11163a;
    --my-unit: #2b1a10;
    --my-unit-edge: #4a2e1d;
    --my-unit-back: #2c1a11;
    --my-shelf-top: #7a5134;
    --my-shelf: #5a3822;
    --my-shelf-shade: #2c1a10;
    --my-sign-board: #22101a;
    --my-sign: #ffe7c2;
    --my-sign-glow: #ff9fb099;
    --my-featured: #ffcf8a;
}
wall {
    background-image: radial-gradient(ellipse 60% 46% at 22% 0%, #8a4c7a44, transparent 70%), radial-gradient(ellipse 60% 46% at 78% 0%, #8a4c7a44, transparent 70%),
        repeating-linear-gradient(0deg, #ffffff05 0px 1px, transparent 1px 3px), linear-gradient(mix(var(--my-wall) 95%, #ffffff), var(--my-wall) 62%, mix(var(--my-wall) 74%, #000000));
}
floor {
    background-image: radial-gradient(circle at 12px 14px, #e8475a 0px 2px, transparent 3px) 0 0 / 46px 30px, radial-gradient(circle at 34px 24px, #3fb7d9 0px 1.6px, transparent 2.6px) 0 0 / 52px 34px,
        radial-gradient(circle at 22px 8px, #ffd34d 0px 1.6px, transparent 2.6px) 0 0 / 60px 26px, linear-gradient(mix(var(--my-floor) 99%, #ffffff), mix(var(--my-floor) 71%, #000000));
}
rack-back { background-image: repeating-linear-gradient(90deg, mix(var(--my-unit-back) 81%, #000000) 0px 1px, transparent 1px 46px); }
unit-back { background-image: repeating-linear-gradient(90deg, mix(var(--my-unit-back) 81%, #000000) 0px 1px, transparent 1px 46px); }

/* The player keeps its own controls (over a playing video: its look, PlayerOverlay's and media-library.css) */
@slot player "Player" controls(own);
</style>
