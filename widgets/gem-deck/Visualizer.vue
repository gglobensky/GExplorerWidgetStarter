<script setup lang="ts">
// widgets/gem-deck/Visualizer.vue
//
// NEW (1.7.0, 2026-12-24; GEM Shell's docs/design/design-2026-12-24-visualizations.md): BARS, the music as GEM Shell
// reads it (sdk.mediaVisual: 64 bands, only this widget's own music). 32 bars with falling caps, in the theme's
// colours (a skin restyles them: data-gem-skin="visualizer", its --deck-viz-bar / --deck-viz-cap / --deck-viz-bg).
// Drawn only while the music plays (and a moment after, as the bars settle); the reading is closed when it goes.
// NEW (1.8.0): a click changes the look: these bars ('classic'), or one of GEM Layer's visualizations drawn by GEM
// Shell's renderer (sdk.mediaVisualization: bars, scope, rings, tunnel, cover-glow), kept per copy (instanceData).
// NEW (1.10.0, Guillaume): right-click ▸ On the wallpaper: the look shown here as GEM's temporary wallpaper while the
// music plays (GEM Shell's sdk.mediaWallpaper; its Dim and Stop are GEM's tray card); its own bars become GEM's Bars
// there. The handle is kept in a lifecycle cell (the copy's, across leaving and coming back).
import { computed, inject, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { WidgetSdk, MediaVisual, MediaVisualization, MediaWallpaper } from 'gexplorer/widgets'

// NEW (1.13.0, Guillaume): the looks are GEM Shell's list (sdk.visualizations()): GEM Layer's, then the user's own
// (the .gemviz files they added: Appearance ▸ Visualizations), read again at each click and menu; right-click lists
// them all. A saved look that's gone (removed) falls back to the classic bars.
// NEW (1.9.0): grow: it fills the room it is given (GEM Deck's window: the bigger the window, the bigger the picture)
const props = defineProps<{ playing: boolean; title?: string; pos?: number; len?: number; grow?: boolean }>()

type Look = { id: string; name: string }
const CLASSIC: Look = { id: 'classic', name: 'Bars (GEM Deck)' }
// Before GEM Shell's list (older shells: GEM Layer's five)
const FIRST_LOOKS: Look[] = [
    CLASSIC, { id: 'bars', name: 'Bars' }, { id: 'scope', name: 'Scope' }, { id: 'rings', name: 'Rings' },
    { id: 'tunnel', name: 'Tunnel' }, { id: 'cover-glow', name: 'Cover glow' },
]
const looks = ref<Look[]>(FIRST_LOOKS)
const look = ref<string>('classic')
const lookName = computed(() => looks.value.find(l => l.id === look.value)?.name ?? look.value)
let drawing: MediaVisualization | null = null

const sdk = inject<WidgetSdk>('widgetSdk')
const box = ref<HTMLElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)

const BARS = 32
const levels = new Float32Array(BARS)
const caps = new Float32Array(BARS)
const capHold = new Float32Array(BARS)

let visual: MediaVisual | null = null
let raf = 0
// 1.13.1 (2026-12-26): frames from the window the canvas is in (GEM may show this deck on another screen, in another
// window: its own frame clock there), and cancelled in that same window
let rafWin: Window = window
const canvasWin = (): Window => canvas.value?.ownerDocument?.defaultView ?? window
function nextFrame() { rafWin = canvasWin(); raf = rafWin.requestAnimationFrame(frame) }
let quietSince = 0
// 1.12.1 (Guillaume: after a resumed job the bars stayed still until pause / play): quiet, the loop stops; this wakes
// it when the music starts (4 times a second), whatever "playing" said meanwhile (a resume says playing at once,
// the file starting more than a second later at GEM's start)
let idle: ReturnType<typeof setTimeout> | null = null
function sleepUntilMusic() {
    if (idle) clearTimeout(idle)
    idle = setTimeout(() => {
        idle = null
        if (!visual || raf) return
        if (visual.read().playing) { quietSince = 0; nextFrame() }
        else sleepUntilMusic()
    }, 250)
}
let colours = { bar: '', cap: '', bg: '' }

/** The colours as the canvas takes them (rgb): resolved through a probe, so a theme's var() or color-mix() works. */
const probe = ref<HTMLElement | null>(null)
function resolved(css: string): string {
    const p = probe.value
    if (!p) return ''
    p.style.color = ''
    p.style.color = css
    return getComputedStyle(p).color
}
function readColours() {
    colours = {
        bar: resolved('var(--deck-viz-bar, var(--accent))'),
        cap: resolved('var(--deck-viz-cap, var(--fg))'),
        bg: resolved('var(--deck-viz-bg, transparent)'),
    }
}

function size(): { w: number; h: number; c: CanvasRenderingContext2D } | null {
    const el = canvas.value
    if (!el) return null
    const dpr = canvasWin().devicePixelRatio || 1   // 1.13.1: its own screen's
    const w = Math.max(1, Math.round(el.clientWidth * dpr)), h = Math.max(1, Math.round(el.clientHeight * dpr))
    if (el.width !== w || el.height !== h) { el.width = w; el.height = h }
    const c = el.getContext('2d')
    return c ? { w, h, c } : null
}

function frame() {
    raf = 0
    const now = performance.now()   // 1.13.1: one clock (each window's frame time starts at its own opening)
    const s = size()
    if (!s || !visual) return
    const r = visual.read()
    // 64 bands into 32 bars (the louder of each pair), risen at once, fallen gently
    for (let i = 0; i < BARS; i++) {
        const v = r.playing ? Math.max(r.bands[i * 2], r.bands[i * 2 + 1]) : 0
        levels[i] = v > levels[i] ? v : levels[i] * 0.86
        if (levels[i] >= caps[i]) { caps[i] = levels[i]; capHold[i] = now }
        else if (now - capHold[i] > 400) caps[i] = Math.max(levels[i], caps[i] - 0.012)
    }
    const { w, h, c } = s
    c.clearRect(0, 0, w, h)
    if (colours.bg && !/rgba\(0, 0, 0, 0\)|transparent/.test(colours.bg)) { c.fillStyle = colours.bg; c.fillRect(0, 0, w, h) }
    const gap = Math.max(1, Math.round(w / BARS * 0.22))
    const bw = (w - gap * (BARS - 1)) / BARS
    const capH = Math.max(2, Math.round(h * 0.04))
    c.fillStyle = colours.bar
    for (let i = 0; i < BARS; i++) {
        const bh = Math.round(levels[i] * (h - capH - 2))
        if (bh > 0) c.fillRect(i * (bw + gap), h - bh, bw, bh)
    }
    c.fillStyle = colours.cap
    for (let i = 0; i < BARS; i++) {
        if (caps[i] <= 0.01) continue
        c.fillRect(i * (bw + gap), h - Math.round(caps[i] * (h - capH - 2)) - capH - 1, bw, capH)
    }
    // Keep drawing while it plays, and a second after (the bars and caps settle), then stop
    const settled = !r.playing && levels.every(x => x < 0.01) && caps.every(x => x < 0.01)
    if (r.playing) quietSince = 0
    else if (!quietSince) quietSince = now
    if (!settled || now - quietSince < 1000) nextFrame()
    else sleepUntilMusic()   // 1.12.1
}

function start() {
    if (look.value !== 'classic') return startGem()
    if (!sdk?.mediaVisual) return
    visual ??= sdk.mediaVisual()
    readColours()
    if (!raf) nextFrame()
}

/** One of GEM Layer's: GEM Shell draws it on our canvas (its own loop, its own pause when nothing plays). */
function startGem() {
    if (drawing || !sdk?.mediaVisualization || !canvas.value) return
    const v = sdk.mediaVisualization(canvas.value, look.value)
    if ('error' in v) {
        console.warn('[gem-deck] visualization:', v.error)
        if (look.value !== 'classic') { look.value = 'classic'; start() }   // 1.13.0: one of yours removed
        return
    }
    drawing = v
    drawing.setTrack({ title: props.title ?? '', pos: props.pos ?? 0, len: props.len ?? 0 })
}

function stopAll() {
    if (raf) rafWin.cancelAnimationFrame(raf)
    raf = 0
    if (idle) clearTimeout(idle)   // 1.12.1
    idle = null
    visual?.close()
    visual = null
    drawing?.stop()
    drawing = null
    const c = canvas.value?.getContext('2d')
    if (c && canvas.value) c.clearRect(0, 0, canvas.value.width, canvas.value.height)
    levels.fill(0); caps.fill(0)
}

const data = sdk?.instanceData?.()
/** 1.13.0: GEM Shell's list, read again (the user adds and removes theirs). */
async function readLooks(): Promise<Look[]> {
    if (!sdk?.visualizations) return looks.value
    try {
        const list = await sdk.visualizations()
        looks.value = [CLASSIC, ...list.map(v => ({ id: v.id, name: v.mine ? `${v.name} (yours)` : v.name }))]
    } catch { /* the list as it was */ }
    return looks.value
}
async function nextLook() {
    const list = await readLooks()
    const i = list.findIndex(l => l.id === look.value)
    await useLook(list[(i + 1) % list.length].id)
}
async function useLook(id: string) {
    look.value = id
    stopAll()
    start()
    if (wallpaper.value?.on) putOnWallpaper()   // 1.10.0: the wallpaper follows the new look
    try { await data?.write('visualizer', { look: look.value }) } catch { /* kept for this run only */ }
}

// ── 1.10.0: on the wallpaper ──
const wallpaper = sdk?.lifecycle ? sdk.lifecycle().cell<MediaWallpaper | null>('vizWallpaper', null) : ref<MediaWallpaper | null>(null)
const wallLook = () => (look.value === 'classic' ? 'bars' : look.value)
function trackNow() { return { title: props.title ?? '', pos: props.pos ?? 0, len: props.len ?? 0 } }
function putOnWallpaper() {
    if (!sdk?.mediaWallpaper) return
    const w = sdk.mediaWallpaper(wallLook())
    if ('error' in w) { console.warn('[gem-deck] wallpaper:', w.error); return }
    w.setTrack(trackNow())
    wallpaper.value = w
}
async function onMenu(e: MouseEvent) {
    if (!sdk?.ui || !sdk.mediaWallpaper) return
    const on = !!wallpaper.value?.on
    const list = await readLooks()
    // 1.13.0: every look (flat menus hold 30: the first 27)
    const id = await sdk.ui().menu(e, [
        on ? { id: 'wall-off', label: 'Off the wallpaper' } : { id: 'wall-on', label: 'On the wallpaper' },
        { id: 'next', label: 'Next look' },
        ...list.slice(0, 27).map(l => ({ id: `look:${l.id}`, label: `${l.id === look.value ? '✓ ' : ''}${l.name}`.slice(0, 80) })),
    ])
    if (id === 'wall-on') putOnWallpaper()
    else if (id === 'wall-off') { wallpaper.value?.stop(); wallpaper.value = null }
    else if (id === 'next') void nextLook()
    else if (id?.startsWith('look:')) void useLook(id.slice('look:'.length))
}

watch(() => [props.title, props.pos, props.len], () => {
    drawing?.setTrack({ title: props.title ?? '', pos: props.pos ?? 0, len: props.len ?? 0 })
    if (wallpaper.value?.on) wallpaper.value.setTrack(trackNow())   // 1.10.0
})

onMounted(async () => {
    try {
        const saved = await data?.read<{ look?: string }>('visualizer')
        const list = await readLooks()   // 1.13.0: yours too (a removed one: the classic bars)
        if (saved?.look && list.some(l => l.id === saved.look)) look.value = saved.look
    } catch { /* the classic bars */ }
    if (props.playing || look.value !== 'classic') start()
})
watch(() => props.playing, on => { if (on) start() })
onBeforeUnmount(stopAll)
</script>

<template>
  <!-- The bars: a skin styles the strip (its height, background) and the bars' colours (custom properties) -->
  <div ref="box" class="deck-viz" :class="{ gem: look !== 'classic', grow }" data-gem-skin="visualizer" role="button" tabindex="0"
       :aria-label="`Visualization: ${lookName}. Click for the next one`" v-gem-tooltip="{ content: lookName, detail: 'Click for the next visualization · Right-click: on the wallpaper' }"
       @click="nextLook" @keydown.enter.prevent="nextLook" @keydown.space.prevent="nextLook" @contextmenu.prevent.stop="onMenu">
    <canvas ref="canvas" class="deck-viz-canvas"></canvas>
    <span ref="probe" class="deck-viz-probe"></span>
  </div>
</template>

<style scoped>
.deck-viz { position: relative; height: var(--deck-viz-h, calc(var(--gem-px, 1px) * 56)); flex: none; cursor: pointer; }
.deck-viz.gem { height: var(--deck-viz-h, calc(var(--gem-px, 1px) * 120)); }   /* GEM's need room to breathe */
/* NEW (1.9.0): in its window, it takes the room left (at least GEM's 120; --deck-viz-h: a fixed height, the card's) */
.deck-viz.grow { flex: 1 1 0; height: auto; min-height: var(--deck-viz-h, calc(var(--gem-px, 1px) * 120)); }
.deck-viz:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.deck-viz-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.deck-viz-probe { position: absolute; width: 0; height: 0; overflow: hidden; }
</style>
