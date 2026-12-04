<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, nextTick, watch, inject } from 'vue'
import { usePlayerState } from './usePlayerState'
import { usePlaylist, reasonText } from './usePlaylist'
import { useMarquee } from './useMarquee'
import { useDnD } from './useDnD'
import { useKeyboardNav } from './useKeyboardNav'
import CompactLayout from './CompactLayout.vue'
import ExpandedLayout from './ExpandedLayout.vue'

import {
    FileRefData,
    useGemContext,
    type WidgetSdk,
    type WidgetMenuItemMessage,
} from 'gexplorer/widgets'
import type { Track } from './usePlayerState'

const isDropActive = ref(false)

const props = defineProps<{
    config?: Record<string, any>
    placement?: {
        context: 'grid' | 'sidebar' | 'embedded'
        layout: string
        size?: any
        resizing: boolean
        resizePhase?: 'active' | 'idle'
    }
    context?: 'sidebar' | 'grid'
    variant?: 'compact' | 'expanded' | 'collapsed'
    width?: number
    height?: number
    theme?: string
    editMode?: boolean
    sourceId: string
}>()

const offWidgetMsg = ref<(() => void) | null>(null)

const onMediaError = (e: Event) => {
    const t = e.target as HTMLMediaElement
    console.error('[Widget] Media error:', {
        src: t.currentSrc || t.src,
        error: t.error?.code,
        errorMessage: t.error?.message,
        currentTrack: state.current.value?.name,
        currentIndex: state.currentIndex.value
    })
}

const expandedLayoutRef = ref<InstanceType<typeof ExpandedLayout> | null>(null)

// Bound to this instance by the host (sandbox C3b): no id passed.
const sdk = inject<WidgetSdk>('widgetSdk')
if (!sdk?.messaging) throw new Error('[gem-deck] widgetSdk.messaging is not available')
const { send, on, cleanup } = sdk.messaging()
if (!sdk.ui) throw new Error('[gem-deck] widgetSdk.ui is not available')
// Snackbars through this instance's ui(): the host shows the widget's name with them.
const ui = sdk.ui()
// The drop helper of this widget's SDK: it says which widget receives (the free
// version, where the widget named itself, is gone; sandbox C3c).
const resolveDropRefs = sdk.resolveDropRefs!

// ===== PLAYER STATE =====
const state = usePlayerState(props.sourceId)

// ===== BACKGROUND PLAYBACK =====
// A job (entry.ts `jobs.playback`) keeps the music element alive when this widget
// unloads: the rack goes on playing the queue, and PlayerCard.vue shows in the
// operations tray meanwhile. Started on the first play; it ends with the card's Stop,
// a cleared queue, or this player being removed from its layout. Pausing keeps it.
const jobs = sdk.jobs!()
function ensurePlaybackJob() {
    jobs.ensure('playback', { title: 'Music' }).hold(state.music)
}
watch(() => state.queue.value.length, n => {
    if (n === 0) { jobs.current('playback')?.end(); ui.setHeaderStatus(null) }
})

// ===== HEADER STATUS =====
// The sidebar's header shows the song: "GEM Deck · Song" ("Paused · Song").
// Kept up to date by the music element's own events (bound once per element), so it
// goes on while no view is mounted: collapsed in the sidebar, the job playing on.
function bindHeaderStatus() {
    const el = state.music as any
    if (el.__lpHeaderStatus) return
    el.__lpHeaderStatus = true
    const { playlists, sel } = state
    const update = () => {
        const pl = playlists.get(sel)
        const it = pl && pl.currentIdx >= 0 ? pl.items[pl.currentIdx] : null
        const name: string = it?.name ?? ''
        ui.setHeaderStatus(name ? (el.paused ? `Paused · ${name}` : name) : null)
    }
    for (const ev of ['play', 'pause', 'ended', 'emptied', 'rack:playlistindex']) el.addEventListener(ev, update)
    update()
}

// Where it is, for recovery (the host saves it at most every 2 s): track, time, playing.
function checkpointPlayback() {
    jobs.current('playback')?.checkpoint({
        trackId: state.current.value?.id ?? null,
        index: state.currentIndex.value,
        position: state.music.currentTime || 0,
        playing: !state.music.paused,
    })
}

// The last run stopped while it played (entry.ts: recovery 'resume'): the queue came back
// with the player's state; continue at the same track and time (paused if it was).
const stopWhenPending = jobs.whenPending('playback', p => {
    const st = (p.state ?? {}) as { trackId?: string | null; index?: number; position?: number; playing?: boolean }
    // By the track (the restored queue may be older than the checkpoint), else by its place
    const byId = st.trackId ? state.queue.value.findIndex(t => t.id === st.trackId) : -1
    const index = byId >= 0 ? byId : typeof st.index === 'number' ? st.index : -1
    if (index < 0 || index >= state.queue.value.length) { p.discard(); return }
    p.resume({ title: 'Music' }).hold(state.music)
    void resumeAt(index, Number(st.position) || 0, st.playing !== false)
})

async function resumeAt(index: number, position: number, playing: boolean) {
    console.log('[gem-deck] resuming', { index, track: state.queue.value[index]?.name, position, playing })
    await play(index)
    if (position > 1) await seekWhenReady(position)
    if (!playing) pause()
}

/**
 * Seeks once the element knows the track's length: a seek before that (readyState 0)
 * may be lost when the browser starts loading. Only on the track it was asked for
 * (the element moved on meanwhile: no seek). Gives up after 5 s.
 */
function seekWhenReady(position: number): Promise<void> {
    const el = state.music
    const src = el.src
    return new Promise<void>(resolve => {
        let timer: ReturnType<typeof setTimeout> | null = null
        const apply = () => {
            el.removeEventListener('loadedmetadata', apply)
            if (timer) clearTimeout(timer)
            if (el.src === src) {
                try { el.currentTime = position } catch { /* not seekable */ }
                console.log('[gem-deck] resumed at', { asked: position, now: el.currentTime, ready: el.readyState })
            }
            resolve()
        }
        if (el.readyState >= 1) { apply(); return }
        el.addEventListener('loadedmetadata', apply)
        timer = setTimeout(apply, 5000)
    })
}


// ===== LAYOUT =====
const widgetRootEl = ref<HTMLElement | null>(null)
const containerWidth = ref(0)

// utility: common parent dir
function commonDir(paths: string[]) {
    const parts = paths.map(p => p.replace(/\\/g, '/').split('/'))
    let i = 0
    while (true) {
        const seg = parts[0][i]
        if (!seg) break
        if (!parts.every(a => a[i] === seg)) break
        i++
    }
    const shared = parts[0].slice(0, i).join('/')
    return shared.endsWith(':') ? shared + '/' : shared || '/'
}

// rAF + idle-gated width pipeline ------------------------------------------
let pendingWidth: number | null = null
let rafForWidth = 0

function commitWidth(w: number) {
    if (Math.abs(w - containerWidth.value) < 1) return
    containerWidth.value = w | 0
}

function scheduleWidth(w: number, src: 'host' | 'ro' = 'ro') {
    pendingWidth = w | 0
    if (props.placement?.resizePhase === 'active' && src === 'ro') return
    if (rafForWidth) return
    rafForWidth = requestAnimationFrame(() => {
        rafForWidth = 0
        if (pendingWidth != null) {
            commitWidth(pendingWidth)
            pendingWidth = null
        }
    })
}

function seedMeasureNow() {
    const el = widgetRootEl.value
    if (!el) return
    const w = Math.round(el.getBoundingClientRect().width || 0)
    if (w) scheduleWidth(w)
}

watch(() => props.placement?.resizePhase, (phase) => {
    if (phase === 'idle' && pendingWidth != null) {
        commitWidth(pendingWidth)
        pendingWidth = null
    }
})
// ---------------------------------------------------------------------------

// 1.3.0 (2026-12-02): GEM Shell's context (the widget contract); the old hostContext was unused
const gem = useGemContext()
void gem

const hostLayout = computed<string>(() =>
    // Priority order:
    // 1. config.view.layout (set by WidgetHost via context menu or cycle button)
    // 2. placement.layout (legacy GridLayout)
    // 3. variant (Sidebar prop)
    // 4. Default to 'expanded'
    props.config?.view?.layout ??
    props.placement?.layout ??
    props.variant ??
    'expanded'
)

const hostWidth = computed(() => {
    const p = props.placement?.size
    return typeof p?.width === 'number' && p.width > 0
        ? p.width
        : typeof props.width === 'number' && props.width > 0
            ? props.width
            : 0
})
watch(hostWidth, (w) => {
    if (w > 0) scheduleWidth(Math.round(w), 'host')
})

const layoutClass = computed(() => {
    // 1.0.6 (2026-11-14): "as at 100 %" text (the thresholds below are at 100 %; GEM Shell's placement.size.textScale)
    const scale = props.placement?.size?.textScale || 1
    const w = (containerWidth.value || hostWidth.value || 0) / scale
    if (w <= 160) return 'micro'
    if (w <= 260) return 'ultra'
    if (w <= 320) return 'narrow'
    if (w <= 400) return 'medium'
    return 'wide'
})

watch(() => hostLayout.value, () => {
    nextTick(() => {
        if (hostLayout.value !== 'compact') seedMeasureNow()
    })
})

// ===== DND (list reordering) =====
const showQueue = state.life.cell<boolean>('ui.showQueue', true)
const dnd = useDnD(
    state.queue,
    state.currentIndex,
    state.selectedIndex,
    showQueue,
    () => expandedLayoutRef.value?.queueEl || null,
    state.toPlaylistItems,
    state.playlists,
    state.sel
)

// ===== PLAYLIST OPS =====
// Files, playlists (M3U8), removing, clearing; plays through play() below.
const playlist = usePlaylist(state, props.sourceId, play)

// ===== KEYBOARD NAV =====
const keyboard = useKeyboardNav(
    state.queue,
    state.selectedIndex,
    state.hasTracks,
    play,
    playlist.removeAt,
    widgetRootEl
)

// ===== MARQUEE =====
const marquee = useMarquee(
    state.currentTitle,
    layoutClass,
    computed(() => props.placement?.resizePhase),
    computed(() => props.config)
)

// Rack index → sync current/selected
type RackIndexEvt = CustomEvent<{
    listId: string
    index?: number
    item?: { id?: string; url?: string } | null
}>
// The rack's index is ITS list's (playable tracks only): the item's id says which queue track.
const onRackIndex = (e: Event) => {
    const d = (e as RackIndexEvt).detail
    let real = state.queueIndexOfRack(typeof d.index === 'number' ? d.index : -1, d.item?.id)
    if (real < 0 && d.item?.url) real = state.queue.value.findIndex(t => t.url === d.item!.url)
    if (real < 0) return
    // Moving on by itself (end of a track, Next): missing tracks it went over are said.
    if (!jumping && !state.shuffle.value) reportSkipped(state.currentIndex.value, real)
    if (state.currentIndex.value !== real) state.currentIndex.value = real
    if (state.selectedIndex.value !== real) state.selectedIndex.value = real
}

/** Missing tracks between <from> and <to> (going forward; a wrap to the start is not reported). */
function reportSkipped(from: number, to: number) {
    if (from < 0 || to <= from + 1) return
    const skipped = state.queue.value.slice(from + 1, to).filter(t => !t.url)
    if (!skipped.length) return
    ui.snack({
        id: 'missing',
        dedupe: 'replace',
        text: skipped.length === 1
            ? `Skipped "${skipped[0].name}": ${reasonText(skipped[0].missingReason)}.`
            : `Skipped ${skipped.length} tracks that can't be played.`,
        timeoutMs: 5000,
    } as any)
}

// ===== PLAYER CONTROLS =====
// Set while playing a track on purpose: the rack's index event that comes with it is a
// jump, not the player moving on by itself (no "skipped" snackbar).
let jumping = 0

/**
 * Plays queue track <index>. A missing one is tried again (the file may be back); still not
 * playable: a snackbar says why and the next playable track after it plays (2026-10-09).
 */
async function playQueueIndex(index: number): Promise<void> {
    if (index < 0 || index >= state.queue.value.length) return
    if (!state.queue.value[index].url && !(await playlist.retryMissing(index))) {
        const t = state.queue.value[index]
        ui.snack({
            id: 'missing',
            dedupe: 'replace',
            text: `Skipped "${t?.name}": ${reasonText(t?.missingReason)}.`,
            timeoutMs: 5000,
        } as any)
        const after = state.queue.value.findIndex((x, i) => i > index && !!x.url)
        if (after < 0) return
        index = after
    }
    const rackIdx = state.rackIndexOf(index)
    if (rackIdx < 0) return
    const id = state.queue.value[index].id
    let idx = -1
    jumping++
    try { idx = await state.playlists.playIndex(state.sel, rackIdx, state.music) }
    finally { jumping-- }
    if (idx < 0) return
    const real = state.queueIndexOfRack(idx, idx === rackIdx ? id : null)
    if (real >= 0) {
        state.currentIndex.value = real
        state.selectedIndex.value = real
        state.isPlaying.value = true
    }
}

async function play(index?: number) {
    await state.prime()
    // Shown in two places (instance 'global'): the other copy's unmount may have
    // unbound the shared queue from the element (no job yet): bind it again.
    state.playlists.bindToHandle(state.sel, state.music)
    state.isLoading.value = true

    if (typeof index === 'number') {
        try { await playQueueIndex(index) } finally { state.isLoading.value = false }
        return
    }

    if (state.currentIndex.value === -1) {
        const first = state.queue.value.findIndex(t => !!t.url)
        if (first >= 0) {
            try { await playQueueIndex(first) } finally { state.isLoading.value = false }
            return
        }
    }

    // Nothing playable on the element (a queue restored after a restart: its stream URLs
    // died with the last run; or its URL failed; or the current track is missing): through
    // the playlist, which mints a new one.
    const el = state.music as any
    if (state.currentIndex.value >= 0 && (!el.currentSrc || el.error || el.networkState === 3)) {
        state.isLoading.value = false
        return play(state.currentIndex.value)
    }

    try { await state.music.play(); state.isPlaying.value = true } catch { state.isPlaying.value = false }
    setTimeout(() => { state.isLoading.value = false }, 300)
}

function pause() {
    state.music.pause()
    state.isPlaying.value = false
}

function togglePlay() {
    if (!state.hasTracks.value) return
    state.isPlaying.value ? pause() : play()
}

// next / prev answer the rack's index: the queue's is found by the rack's current item.
function afterRackMove(idx: number) {
    if (idx < 0) { pause(); return }
    const pl = state.playlists.get(state.sel)
    const real = state.queueIndexOfRack(idx, pl?.items?.[idx]?.id)
    if (real >= 0) {
        state.currentIndex.value = real
        state.selectedIndex.value = real
    }
}

function next() {
    state.playlists.next(state.sel, state.music).then(afterRackMove)
}

function prev() {
    state.playlists.prev(state.sel, state.music).then(afterRackMove)
}

/**
 * 1.4.0 (2026-12-02): the values GEM Deck exposes to skins (the <style skin> block's @values; v-gem-values on its
 * root): whether it plays, how far the track has played, the volume, the speed. A skin turns reels with them.
 */
const skinValues = computed(() => ({
    playing: !!state.isPlaying.value,
    progress: state.duration.value ? Math.min(1, Math.max(0, state.currentTime.value / state.duration.value)) : 0,
    volume: Number(state.volume.value ?? 0),
    speed: Number(state.playbackRate.value ?? 1),
}))

/** 1.3.0: a fraction of the track (Timeline.vue), was the range input's event. */
function seek(fraction: number) {
    if (!state.duration.value || !Number.isFinite(fraction)) return
    state.music.currentTime = Math.min(1, Math.max(0, fraction)) * state.duration.value
}

function adjustSpeed(delta: number) {
    const newRate = Math.max(0.25, Math.min(3.0, state.playbackRate.value + delta))
    state.playbackRate.value = newRate
    applyPlaybackRate()
}

function applyPlaybackRate() {
    const r = Number(state.playbackRate.value ?? 1)
        // defaultPlaybackRate helps survive source changes in some browsers / flows
        ; (state.music as any).defaultPlaybackRate = r
    state.music.playbackRate = r
}

function setVolume(v: number) {
    const clamped = Math.min(1, Math.max(0, v))
    state.volume.value = clamped
    if (clamped > 0) state.lastNonZeroVolume.value = clamped
    state.music.volume = clamped
}

function toggleMute() {
    setVolume(state.volume.value > 0 ? 0 : state.lastNonZeroVolume.value || 0.5)
}

function volInput(v: number) {
    setVolume(v)
}

function toggleShuffle() {
    state.shuffle.value = !state.shuffle.value
    state.playlists.setOptions(state.sel, { shuffle: state.shuffle.value })
}

function toggleRepeat() {
    state.repeat.value = state.repeat.value === 'off' ? 'all' : state.repeat.value === 'all' ? 'one' : 'off'
    state.playlists.setOptions(state.sel, { repeat: state.repeat.value })
}

async function clickPick() {
    // The host's file dialog: audio files and playlists (.m3u / .m3u8).
    await playlist.openViaDialog()
}

function toggleQueue() {
    showQueue.value = !showQueue.value
}

// ===== QUEUE RENAME =====
// The layout's ✎ opens the shell's rename box over the queue's head; the name arrives here.
function renameQueue(name: string) {
    const v = name.trim()
    if (v) state.queueName.value = v
}

// ===== ROW INTERACTIONS =====
async function onRowDblClick(track: any) {
    if (dnd.isDragging.value) return
    const realIdx = state.queue.value.findIndex(t => t.id === track.id)
    if (realIdx >= 0) await play(realIdx)
}

function onRowClick(index: number) {
    keyboard.selectRow(index)
}

// ===== DRAG & DROP (FILES) =====
const draggingOver = ref(false)

function prevent(e: Event) { e.preventDefault(); e.stopPropagation() }
function onDragEnter(e: DragEvent) { prevent(e); draggingOver.value = true }
function onDragOver(e: DragEvent) { prevent(e) }
function onDragLeave(e: DragEvent) { prevent(e); draggingOver.value = false }

/**
 * A drop on the 'queue' zone (manifest drop.zones.queue). The host already kept
 * only the audio files (autoFilter): a small drag arrives as file refs, a large
 * selection as a reference that resolveDropRefs expands (only its audio files).
 */
async function handleDrop(payload: any) {
    let refs: FileRefData[]
    try {
        refs = await resolveDropRefs(payload)
    } catch (err: any) {
        console.warn('[gem-deck] drop not resolved:', err)
        ui.snack({
            id: 'drop',
            dedupe: 'replace',
            text: err?.code === 'E_SELECTION_STALE'
                ? 'The folder changed during the drag. Drag the files again.'
                : `Could not add the dropped files: ${err?.message ?? err}`,
            timeoutMs: 6000,
        })
        return
    }
    if (!refs.length) return
    // Audio files are added (playing when nothing could play before); a playlist file asks
    // "Add / Replace" when the queue isn't empty.
    await playlist.addPaths(refs.filter(r => !(r as any).isDirectory).map(r => r.path))
}

async function onDrop(e: DragEvent) {
    prevent(e)
    draggingOver.value = false

    if (e.dataTransfer?.files?.length) await playlist.addFiles(e.dataTransfer.files)
}

// ===== MEDIA EVENTS =====
const onMediaPlay = () => { applyPlaybackRate(); state.isPlaying.value = true; ensurePlaybackJob() }
const onMediaPause = () => { state.isPlaying.value = false; checkpointPlayback() }
const onTimeUpdate = async () => {
    state.currentTime.value = state.music.currentTime || 0
    checkpointPlayback()
}

const onLoadedMeta = (e: Event) => {
    applyPlaybackRate()
    const el = (e.target as HTMLMediaElement | null) ?? state.music
    const dur = Number.isFinite(el.duration) ? el.duration : 0

    state.duration.value = dur

    // FIX (1.1.0, Guillaume: two songs showing the same length): the length goes to the track the ELEMENT loaded,
    // found by its address. It went to "the current track", but the element starts loading the next one before the
    // player's index moves to it, so a track's length was saved on the one before (and kept: restarts showed it).
    // Not found (an address renewed by the rack): nothing saved; the length read at start covers it.
    const tr = trackOfElement(el)
    if (tr && dur > 0) tr.duration = dur
}

/** NEW (1.1.0): the queue track <el> plays, by its address (the queue's own, else the rack's item with it). */
function trackOfElement(el: { currentSrc?: string; src?: string }): Track | null {
    const src = el.currentSrc || el.src
    if (!src) return null
    const abs = (u: string | undefined) => { try { return u ? new URL(u, location.href).href : '' } catch { return u ?? '' } }
    const q = state.queue.value
    const own = q.find(t => t.url && abs(t.url) === src)
    if (own) return own
    const pl = state.playlists.get(state.sel)
    const item = pl?.items?.find((it: any) => abs(it?.src) === src)
    return item ? q.find(t => t.id === item.id) ?? null : null
}


const onVolumeChange = () => {
    const v = state.music.volume
    if (v !== state.volume.value) {
        state.volume.value = v
        if (v > 0) state.lastNonZeroVolume.value = v
    }
}

function hydrateFromHandle() {
    // Back while the job played on: the rack may have moved to another track meanwhile.
    if (jobs.current('playback')) {
        const pl = state.playlists.get(state.sel)
        const item = pl && pl.currentIdx >= 0 ? pl.items[pl.currentIdx] : null
        const real = item ? state.queue.value.findIndex(t => t.id === item.id) : -1
        if (real >= 0) {
            state.currentIndex.value = real
            state.selectedIndex.value = real
        }
    }
    state.volume.value = state.music.volume
    if (state.volume.value > 0) state.lastNonZeroVolume.value = state.volume.value
    state.isPlaying.value = !state.music.paused
    state.currentTime.value = state.music.currentTime || 0
    state.duration.value = state.music.duration || 0
}

// ===== LIFECYCLE =====
let resizeObserver: ResizeObserver | null = null

onMounted(async () => {
    console.log('[gem-deck] mounted with sourceId:', props.sourceId)
    state.music.addEventListener('play', onMediaPlay)
    state.music.addEventListener('pause', onMediaPause)
    state.music.addEventListener('timeupdate', onTimeUpdate)
    state.music.addEventListener('loadedmetadata', onLoadedMeta as any)
    state.music.addEventListener('volumechange', onVolumeChange)
    state.music.addEventListener('error', onMediaError)
    state.music.addEventListener('rack:playlistindex', onRackIndex as EventListener)

    state.playlists.register(state.sel, state.toPlaylistItems(), {
        autoNext: 'linear',
        repeat: state.repeat.value,
        shuffle: state.shuffle.value,
        dedupe: false
    })
    state.playlists.setItems(state.sel, state.toPlaylistItems(), { keepCurrent: true })
    state.playlists.bindToHandle(state.sel, state.music)
    bindHeaderStatus()

    await nextTick()
    seedMeasureNow()
    resizeObserver = new ResizeObserver((entries) => {
        const e = entries[0]
        const w = 'contentBoxSize' in e && e.contentBoxSize
            ? (Array.isArray(e.contentBoxSize) ? e.contentBoxSize[0].inlineSize : e.contentBoxSize[0].inlineSize)
            : e.contentRect.width
        scheduleWidth(Math.round(w), 'ro')
    })
    if (widgetRootEl.value) resizeObserver.observe(widgetRootEl.value)

    hydrateFromHandle()

    applyPlaybackRate()

    // Every track's length read again (1.1.0: also the ones that have one: a length saved on the wrong track by the
    // bug fixed in onLoadedMeta is put right).
    void playlist.probeDurations(true)

    on('dnd:drop', async (msg: any) => {
        if (msg.payload?.zone !== 'queue') return
        const payload = msg.payload?.data
        if (payload?.type === 'gex/file-refs' || payload?.type === 'gex/file-selection') await handleDrop(payload)
    })
    // 'widget:action' (context menu: Play / Enqueue) comes through the host, which calls
    // the exposed onWidgetAction below: listening to it here too ran each action twice.
})


async function onWidgetAction(msg: any) {
    console.log('[gem-deck] handler fired, sourceId:', props.sourceId)
    if (msg.topic !== 'widget:action') return
    console.log('[gem-deck] widget:action received', msg.payload)

    const { actionId, tokens, args } = msg.payload
    // The selection's audio files and playlists (the host filtered it by the actions'
    // extensions: entry.ts), as a list; tokens.paths is the same, newline-joined.
    const paths: string[] = Array.isArray(args?.paths) ? args.paths
        : String(tokens?.paths ?? tokens?.path ?? '').split('\n').filter(Boolean)
    const skipped = Number(args?.skipped) || 0
    if (!paths.length) return

    // Play: an empty queue becomes them; else asks (Add and play / Replace / Cancel).
    // Enqueue: added at the end (plays when nothing could play before).
    if (actionId === 'play') await playlist.addPaths(paths, 'play', skipped)
    else if (actionId === 'enqueue') await playlist.addPaths(paths, 'add', skipped)
}

// ===== CONTEXT MENUS (claude/widget-context-menus-design.md, 2026-10-09) =====
// The host builds them: this widget's own items (entry.ts menus.items, back to onMenuItem),
// other widgets' actions for the context, and the user's own commands. A track's menu has
// its file as subject (other widgets' actions and the user's commands get its path).

/** Right-click on a queue row: the track's menu (the row gets selected, so it shows what the menu is about). */
function onTrackMenu(t: Track, e: MouseEvent) {
    const idx = state.queue.value.findIndex(x => x.id === t.id)
    if (idx >= 0) state.selectedIndex.value = idx
    void ui.contextMenu(e, {
        context: 'player.track',
        ref: t.id,
        selection: t.sourcePath ? [t.sourcePath] : [],
        widgetConfig: props.config,
    })
}

/** Right-click anywhere else on the player: its menu (Add files…, playlists, Clear, Layout). */
function onPlayerMenu(e: MouseEvent) {
    void ui.contextMenu(e, { context: 'player.background', widgetConfig: props.config })
}

/** One of this widget's menu items was chosen (the host calls it: defineExpose below). */
async function onMenuItem(m: WidgetMenuItemMessage) {
    const index = m.ref ? state.queue.value.findIndex(t => t.id === m.ref) : -1
    switch (m.itemId) {
        // Track menu (the track may be gone since the menu opened: then nothing happens)
        case 'play': if (index >= 0) await playQueueIndex(index); break
        case 'remove': if (index >= 0) await playlist.removeAt(index); break
        case 'replace': if (m.ref) await playlist.replaceItem(m.ref); break
        // Player menu
        case 'add': await playlist.openViaDialog(); break
        case 'open': await playlist.openPlaylistViaDialog(); break
        case 'save': await playlist.savePlaylist(); break
        case 'clear': await playlist.confirmClearQueue(); break
        default: console.warn('[gem-deck] unknown menu item', m.itemId)
    }
}

onBeforeUnmount(() => {
    if (rafForWidth) cancelAnimationFrame(rafForWidth)
    resizeObserver?.disconnect()

    state.music.removeEventListener('play', onMediaPlay)
    state.music.removeEventListener('pause', onMediaPause)
    state.music.removeEventListener('timeupdate', onTimeUpdate)
    state.music.removeEventListener('loadedmetadata', onLoadedMeta as any)
    state.music.removeEventListener('volumechange', onVolumeChange)
    state.music.removeEventListener('error', onMediaError)
    state.music.removeEventListener('rack:playlistindex', onRackIndex as EventListener)

    stopWhenPending()
    // While the playback job runs, the rack keeps going through the queue without us.
    if (!jobs.current('playback')) state.playlists.unbind(state.sel)
    cleanup()
})
/** One of entry.ts's commands, by its key (the host calls it while the player has the user's focus). */
function onCommand(id: string) {
    if (id === 'play-pause') togglePlay()
    else if (id === 'next-track') { if (state.canNext.value) next() }
    else if (id === 'previous-track') { if (state.canPrev.value) prev() }
    else if (id === 'remove-track') keyboard.removeSelected()
}

defineExpose({ onWidgetAction, onMenuItem, onCommand })
</script>

<template>
  <div
    ref="widgetRootEl"
    v-gex-drop="'queue'"
    class="widget-root"
    v-gem-values="skinValues"
    @contextmenu="onPlayerMenu"
    :style="{ '--widget-w': (containerWidth || hostWidth) + 'px' }"
  >
    <!-- Compact Layout -->
    <CompactLayout
      v-if="hostLayout === 'compact'"
      :current="state.current.value"
      :has-tracks="state.hasTracks.value"
      :is-playing="state.isPlaying.value"
      :volume="state.volume.value"
      :volume-icon="state.volumeIcon.value"
      :is-drop-active="isDropActive"
      :play-tooltip="`${state.isPlaying.value ? 'Pause' : 'Play'}${state.current.value ? '\n' + state.current.value.name : ''}`"
      :current-time="state.currentTime.value"
      :duration="state.duration.value"
      @seek="seek"
      @click-pick="clickPick"
      @vol-input="volInput"
      @toggle-mute="toggleMute"
    />

    <!-- Expanded Layout -->
    <ExpandedLayout
      v-else
      ref="expandedLayoutRef"
      :queue="state.queue.value"
      :display-queue="dnd.displayQueue.value"
      :current-index="state.currentIndex.value"
      :selected-index="state.selectedIndex.value"
      :current="state.current.value"
      :has-tracks="state.hasTracks.value"
      :can-prev="state.canPrev.value"
      :can-next="state.canNext.value"
      :is-playing="state.isPlaying.value"
      :is-loading="state.isLoading.value"
      :current-time="state.currentTime.value"
      :duration="state.duration.value"
      :volume="state.volume.value"
      :is-drop-active="isDropActive"
      :repeat="state.repeat.value"
      :shuffle="state.shuffle.value"
      :queue-name="state.queueName.value"
      :volume-icon="state.volumeIcon.value"
      :playback-rate="state.playbackRate.value"
      :playback-rate-label="state.playbackRateLabel.value"
      :sortable-state="dnd.sortableState.value"
      :layout-class="layoutClass"
      :show-queue="showQueue"
      :marquee-on="marquee.marqueeOn.value"
      :marquee-dir="marquee.marqueeDir.value"
      :resize-phase="props.placement?.resizePhase"
      :set-marquee-box="marquee.setMarqueeBox"
      :set-marquee-copy="marquee.setMarqueeCopy"
      @seek="seek"
      @adjust-speed="adjustSpeed"
      @toggle-shuffle="toggleShuffle"
      @toggle-repeat="toggleRepeat"
      @click-pick="clickPick"
      @toggle-mute="toggleMute"
      @vol-input="volInput"
      @toggle-queue="toggleQueue"
      @rename-queue="renameQueue"
      @save-playlist="playlist.savePlaylist"
      @clear-queue="playlist.confirmClearQueue"
      @row-dblclick="onRowDblClick"
      @row-click="onRowClick"
      @start-row-drag="dnd.startRowDrag"
      @remove-at="playlist.removeAt"
      @row-menu="onTrackMenu"
      @drag-enter="onDragEnter"
      @drag-over="onDragOver"
      @drag-leave="onDragLeave"
      @drop="onDrop"
    />
  </div>
</template>

<style scoped>
/* A column the layout fills (grid), or follows (sidebar: as tall as the queue, up to its maximum) */
.widget-root {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}
</style>

<style skin>
/* GEM Deck's look, what a skin changes (1.3.0, 2026-12-02): its colours (the theme's), the panel, buttons, the
   timeline (band, line, played part, needle), the queue (its name bar, rows, the playing one, the drag marks) and the
   small layout's strip. Today's look as its default skin; layout stays in the layouts' CSS. A skin may make it a
   cassette deck, and the small layout a radio. */
@colours deck "GEM Deck" at(.player-root, .compact) glass {
    base "Background": fill theme(surface2);
    field "Bars and strips": fill theme(bg) on(base);
    raised "Buttons, hovered": fill theme(surface3) on(base);
    text "Text": theme(fg) on(base);
    edge "Lines": decor theme(border) on(base);
    accent "Highlight": control theme(accent) on(base);
}

/* 1.4.0: the values it exposes (set on its root: v-gem-values); a skin uses them as states (:playing) or with from() */
/* 1.6.0 (2026-12-03; GEM Shell's claude/cassette-deck-design.md): what a skin may ask for (each its first option here: today's
   look): a cassette between the controls and the queue, the timeline's minute numbers, the small layout as a radio */
@variant cassette "Cassette": none "None", shown "Shown";
@variant scale "Timeline's scale": none "None", minutes "Minutes";
@variant small "Small layout": strip "Title strip", radio "Radio";

@values deck "GEM Deck" {
    playing "Playing": yes/no;
    progress "Track played": 0 to 1;
    volume "Volume": 0 to 1;
    speed "Playback speed": 0.25 to 3;
}

/* Its slots */
@slot panel "Player" states(drop-target "A drop goes here", pressing "A row pressed");
@slot panel.compact "Player (small)";
@slot button "Buttons" states(on "Turned on", loading "Loading");
@slot button.play "Play / pause";
@slot button.previous "Previous track";
@slot button.next "Next track";
@slot button.speed "Speed";
@slot button.shuffle "Shuffle";
@slot button.repeat "Repeat";
@slot button.volume "Volume";
@slot button.add "Add files (small)";
@slot icon-button "Small buttons";
@slot icon-button.remove "Remove from the queue";
@slot time "Times";
@slot band "Timeline" states(dragging "Being dragged");
@slot band-track "Timeline's line";
@slot band-fill "Timeline, played";
@slot needle "Timeline's needle";
@slot queue-head "Queue name bar";
@slot row "Queue rows" states(current "Playing", missing "Can't be played", dragged "Being moved");
@slot row.head "Queue column titles";
@slot row-title "Track names";
@slot row-number "Track numbers";
@slot row-length "Track lengths";
@slot strip "Title strip (small)";
@slot band-mark "Timeline's numbers";            /* 1.6.0: the variants' slots */
@slot band-unit "Timeline's unit (MIN)";
@slot cassette "Cassette";
@slot cassette-label "Cassette's label";
@slot icon-button.cassette "Buttons on the cassette";   /* 1.6.2: ✎, 🗑, ➕, 💾 (the queue's head is the cassette then) */
@slot label-title "Label: the queue's name";
@slot label-line "Label: tracks and length";
@slot cassette-window "Cassette's window";
@slot tape.left "Tape, left (plays out)";
@slot tape.right "Tape, right (winds in)";
@slot reel.left "Reel, left";
@slot reel.right "Reel, right";
@slot radio-dial "Radio dial" states(dragging "Being dragged");   /* 1.6.1: the small layout's radio */
@slot radio-band.top "Radio: top band";
@slot radio-band.middle "Radio: middle band";
@slot radio-band.bottom "Radio: bottom band";
@slot radio-needle "Radio: needle";
@slot note "Empty queue";

@keyframes deck-pulse { 0% { opacity: 100%; } 50% { opacity: 60%; } 100% { opacity: 100%; } }
@keyframes deck-in { 0% { opacity: 0; } 100% { opacity: 100%; } }
@keyframes deck-out { 0% { opacity: 100%; } 100% { opacity: 0; } }

/* ── The panel ── */
panel { border-color: var(--my-edge); border-radius: 8px; }
panel:drop-target { border-color: var(--my-accent); border-style: dashed; }
panel.compact { border-color: #00000000; border-radius: 0; }

/* ── Buttons ── */
button {
    background-color: var(--my-base);
    border: 1px solid var(--my-edge);
    border-radius: 6px;
    color: var(--my-text);
    transition: 120ms ease;
}
button:hover { background-color: var(--my-raised); border-color: var(--my-accent); }
button:disabled { opacity: 50%; }
button:on { color: var(--my-accent); }
button.play { border-color: var(--my-accent); box-shadow: inset 0 0 0 1px var(--my-accent); }
button.play:on { color: var(--my-text); }
button.play:loading { animation: deck-pulse 600ms ease-in-out infinite; }
icon-button {
    background-color: var(--my-base);
    border: 1px solid var(--my-edge);
    border-radius: 4px;
    color: var(--my-text);
    transition: 120ms ease;
}
icon-button:hover { background-color: var(--my-raised); border-color: var(--my-accent); }

/* ── The timeline ── */
time { opacity: 80%; }
band:focus-visible { outline: 2px solid var(--my-accent); outline-offset: 2px; }
band-track { background-color: mix(var(--my-text) 25%, transparent); border-radius: 2px; }
band-fill { background-color: var(--my-accent); border-radius: 2px; }
needle { background-color: var(--my-accent); border-radius: 50%; box-shadow: 0 0 0 2px var(--my-base); transition: 120ms ease; }
needle:hover { scale: 115%; }

/* ── The queue ── */
queue-head { background-color: var(--my-field); border: 1px solid var(--my-edge); border-radius: 6px; transition: 120ms ease; }
queue-head:hover { background-color: var(--my-raised); }
row {
    background-color: var(--my-base);
    box-shadow: inset 0 1px 0 mix(var(--my-text) 5%, transparent);
    transition: 120ms ease;
    -gem-glide: 160ms ease-out;
}
row.head { box-shadow: none; }
row:selected::after {   /* a ring inside its edge (the playing row's mark is ::before) */
    content: ""; top: 0; right: 0; bottom: 0; left: 0;
    border: 2px solid var(--my-accent);
}
row:current {
    background-image: linear-gradient(90deg, mix(var(--my-accent) 10%, transparent), #00000000 60%);
    box-shadow: inset 0 0 0 1px mix(var(--my-accent) 28%, transparent);
}
row:current::before {
    content: ""; top: 0; right: auto; bottom: 0; left: 0; width: 3px;
    background-color: var(--my-accent); border-radius: 2px;
}
row:missing { opacity: 70%; }
row:dragged { box-shadow: 0 10px 28px #00000047, inset 0 0 0 2px var(--my-accent); }
row:pressing:hover { background-color: mix(var(--my-accent) 12%, transparent); box-shadow: inset 0 0 0 1px var(--my-accent); }
row:arrived { animation: deck-in 200ms ease-out; }
row:leaving { animation: deck-out 150ms ease-in forwards; }
row-title:current { font-weight: 600; color: mix(var(--my-accent) 25%, var(--my-text)); }
row-number { opacity: 60%; }
row-length { opacity: 80%; }

/* ── 1.6.0: the variants' parts, plain in the theme's colours (a skin choosing them dresses them its way) ── */
@keyframes deck-spin { from { rotate: -180deg; } to { rotate: 180deg; } }   /* FIX (1.6.3): a whole turn (was a third: the dashed ring doesn't repeat every 120°, it jerked at each loop) */
band-mark { opacity: 70%; }
band-unit { opacity: 55%; }
cassette { background-color: var(--my-field); border: 1px solid var(--my-edge); border-radius: 8px; }
cassette-label { background-color: var(--my-raised); border-radius: 4px; }
label-title { font-weight: 600; }
cassette-label:hover { background-color: mix(var(--my-raised) 85%, var(--my-text)); }   /* 1.6.2: it folds the list */
label-line { opacity: 70%; }
cassette-window { background-color: var(--my-base); border: 1px solid var(--my-edge); border-radius: 6px; }
tape.left { background-color: mix(var(--my-text) 25%, var(--my-base)); border-radius: 50%; scale: from(progress, 100%, 50%); }
tape.right { background-color: mix(var(--my-text) 25%, var(--my-base)); border-radius: 50%; scale: from(progress, 50%, 100%); }
reel.left, reel.right {
    border: 3px dashed var(--my-text);
    border-radius: 50%;
    animation: deck-spin 4800ms linear infinite;   /* the same speed as before (a whole turn: 3 × 1600 ms) */
    -gem-play: paused;
}
reel.left:playing, reel.right:playing { -gem-play: running; }

/* ── 1.6.1: the radio (variant small "radio"): an old set's band dial, lit glass, printed bands, a red needle ── */
radio-dial {
    background-color: mix(var(--my-text) 82%, var(--my-base));
    background-image: linear-gradient(180deg, #ffffff26 0%, #ffffff00 45%, #00000026 100%);
    border: 2px solid var(--my-edge);
    border-radius: 4px;
    box-shadow: inset 0 1px 5px #00000073;
    color: var(--my-base);
}
radio-dial:focus-visible { outline: 2px solid var(--my-accent); outline-offset: 2px; }
radio-band.top { border-bottom: 1px solid mix(var(--my-base) 45%, #00000000); font-family: sans-serif; font-weight: 700; }
radio-band.middle { border-bottom: 1px solid mix(var(--my-base) 45%, #00000000); font-family: sans-serif; font-weight: 700; }
radio-band.bottom { font-family: sans-serif; font-weight: 700; }
radio-band.top::before { content: "MW"; inset: 0 auto 0 0; width: 16px; opacity: 60%; }
radio-band.top::after { content: "55   60   70   80   100   120   160"; inset: 0 0 0 18px; text-align: center; }   /* spaced by no-break spaces (they don't collapse) */
radio-band.middle::before { content: "SW"; inset: 0 auto 0 0; width: 16px; opacity: 60%; }
radio-band.middle::after { content: "6   7   9   11   13   15   17   21"; inset: 0 0 0 18px; text-align: center; }
radio-band.bottom::before { content: "FM"; inset: 0 auto 0 0; width: 16px; opacity: 60%; }
radio-band.bottom::after { content: "88   92   96   100   104   108"; inset: 0 0 0 18px; text-align: center; }
radio-needle { background-color: #d8352a; box-shadow: 0 0 4px #ff3b2f99; border-radius: 1px; }

/* ── The small layout ── */
strip { background-color: var(--my-field); border: 1px solid var(--my-edge); border-radius: 6px; }
note { opacity: 85%; }
</style>
