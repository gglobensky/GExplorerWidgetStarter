<!-- widgets/monitor/Widget.vue -->
<!--
    GEM MONITOR: the computer's resources (sdk.monitor(), MONITOR-SHELL-ADDITIONS.md).
      toolbar   at a glance: the numbers you chose (CPU and memory by default, a right-click picks them: per copy) and
                a strip of one bar per core. A click opens the detail view under it; 📌 pins it as a window (it stays
                while you work; the button then brings it back).
      grid      tiles (TilesView): gauges, graphs, the cores, the busiest programs; ✎ moves, resizes, adds and removes
                them (GEM Shell's grid engine); ☰ opens the detail view over them.
      sidebar   the same panel, narrow.
    One watch per copy (store.ts): only what is on screen is read, and what a recording needs (live.ts keeps both
    while one runs with this view gone).
-->
<template>
    <div class="gm-widget" :class="['p-' + context, { 'tb-tiny': context === 'toolbar' && gem.box.width > 0 && gem.box.width <= 90 }]" ref="rootEl">
        <button v-if="context === 'toolbar'" ref="toolBtn" type="button" class="gm-toolbtn" data-gem-skin="tool-button" :data-gem-state="popOpen || pinned ? 'open' : undefined"
                v-gex-tooltip="toolTip" aria-label="GEM Monitor" @click="toggleDetail" @contextmenu.prevent="configure">
            <Gauge :value="s?.cpu?.total ?? 0" mini :size="22" />
            <template v-if="store.st.state === 'ready'">
                <span v-for="m in shown" :key="m" class="gm-tb-item" :class="'k-' + m">
                    <span class="gm-tb-k">{{ LABELS[m] }}</span>
                    <b class="gm-tb-v">{{ valueOf(m) }}</b>
                    <CoreStrip v-if="m === 'cpu' && toolbar.cores && s?.cpu?.cores.length" :cores="s.cpu.cores" class="gm-tb-cores" />
                </span>
            </template>
            <span v-else-if="store.st.state === 'declined'" class="gm-tb-item gm-dim">Allow…</span>
            <span v-if="rec.st.state === 'recording'" class="gm-tb-rec" data-gem-skin="icon-button.clock" v-gex-tooltip="`Recording: ${recClock}`"><span class="gm-rec-dot"></span>{{ recClock }}</span>
            <span v-else-if="rec.st.state === 'done'" class="gm-tb-rec" data-gem-skin="icon-button.clock" data-gem-state="done" v-gex-tooltip="'A recording waits to be saved (click: the details)'">💾</span>
        </button>
        <template v-else-if="context === 'grid'">
            <TilesView :store="store" :recorder="rec" :pages="config?.view?.pages" :legacy-tiles="config?.view?.tiles" :page="config?.view?.page"
                       :text-scale="placement?.size?.textScale" :on-save="saveTiles" @details="showDetails = true" />
            <DetailView v-if="showDetails" :store="store" :recorder="rec" mode="panel" :interval="interval" :on-interval="setRefresh" :background="background" :on-background="setBackground" :on-back="() => showDetails = false" />
        </template>
        <DetailView v-else :store="store" :recorder="rec" mode="panel" :interval="interval" :on-interval="setRefresh" :background="background" :on-background="setBackground" />
    </div>
</template>

<script setup lang="ts">
import './monitor.css'
import { ref, computed, inject, onMounted, onBeforeUnmount, watch } from 'vue'
import type { WidgetSdk, MonitorSet, WidgetWindowHandle, WidgetPopoverHandle } from 'gexplorer/widgets'
import { useGemContext } from 'gexplorer/widgets'   // 1.2.0: GEM Shell's context (the widget contract): where it is
import Gauge from './Gauge.vue'
import CoreStrip from './CoreStrip.vue'
import DetailView from './DetailView.vue'
import TilesView, { type TileLayout } from './TilesView.vue'
import { pct, bytes, rate, clock } from './store'
import { enterLive } from './live'

const props = defineProps<{
    sourceId: string
    config?: Record<string, any>
    placement?: { context?: 'grid' | 'sidebar' | 'toolbar' | 'embedded' | 'window' | 'dialog'; size?: any }
}>()

const sdk = inject<WidgetSdk>('widgetSdk')!
const ui = sdk.ui!()
// CHANGED (1.2.0): the place from GEM Shell's context (was placement.context)
const gem = useGemContext()
const context = computed<'grid' | 'sidebar' | 'toolbar'>(() => {
    const c = gem.place
    return c === 'toolbar' ? 'toolbar' : c === 'sidebar' ? 'sidebar' : 'grid'
})
const rootEl = ref<HTMLElement | null>(null)
const toolBtn = ref<HTMLElement | null>(null)

// ── This copy's choices (its view) ──────────────────────────────────────────

type Metric = 'cpu' | 'ram' | 'gpu' | 'disk' | 'net' | 'self'
const METRICS: Metric[] = ['cpu', 'ram', 'gpu', 'disk', 'net', 'self']
const LABELS: Record<Metric, string> = { cpu: 'CPU', ram: 'RAM', gpu: 'GPU', disk: 'Disk', net: 'Net', self: 'GEM' }
const SET_OF: Record<Metric, MonitorSet> = { cpu: 'cpu', ram: 'memory', gpu: 'gpu', disk: 'disks', net: 'network', self: 'self' }

const toolbar = computed<{ show: Metric[]; cores: boolean }>(() => {
    const t = props.config?.view?.toolbar ?? {}
    const show = Array.isArray(t.show) ? t.show.filter((m: any) => METRICS.includes(m)) : ['cpu', 'ram']
    return { show: show.length ? show : ['cpu'], cores: t.cores !== false }
})
const shown = computed(() => toolbar.value.show)
// CHANGED (1.1.1): GEM Monitor's settings (every copy: Settings ▸ GEM Monitor; ⏱ changes them), were this copy's view
const settings = sdk.settings?.()
const intervalMs = computed(() => {
    const v = Number(settings?.values.intervalMs)
    return [500, 1000, 2000, 5000].includes(v) ? v : 1000
})

/** The refresh rate, read live by the detail views (a popover's or a window's props aren't reactive). */
const interval = { get value() { return intervalMs.value } }
/** NEW (1.1.0, #8): "Keep the graphs running in the background" (1.1.1: a setting; off by default), read live too. */
const backgroundOn = computed(() => settings?.values.background === true)
const background = { get value() { return backgroundOn.value } }
function setBackground(on: boolean) { void settings?.set?.('background', on) }

function saveView(patch: Record<string, unknown>) { void sdk.setView?.(patch) }
/** The grid's pages of tiles, as arranged, and the one shown (this copy's view: another copy in the same hub keeps its own). */
function saveTiles(layout: TileLayout) { saveView({ pages: layout.pages, page: layout.page }) }
const showDetails = ref(false)
function setRefresh(ms: number) {
    void settings?.set?.('intervalMs', ms)
    // 1.1.2: GEM Shell reads the graphics card once a second at most (its counters are the costly ones)
    if (ms < 1000) void ui.snack({ id: 'gem-monitor-gpu', text: 'Every 0.5 s: the graphics card is still read once a second, the costliest reading. The rest follows the rate.', dedupe: 'replace', timeoutMs: 6000 })
}

// ── The readings ────────────────────────────────────────────────────────────

// This instance's readings and recorder: kept while a recording runs with this view gone (live.ts, the job's card)
const live = enterLive(sdk, () => intervalMs.value, () => backgroundOn.value)
const store = live.store
/** This copy's recorder (⏺ in the details): a background job, it goes on when this view leaves (RecordingCard). */
const rec = live.rec
const recClock = computed(() => { void rec.st.count; return clock(rec.elapsed()) })
// 1.1.1: the rate changed (here, in another copy, or on the Settings page): the watch follows
watch(intervalMs, () => store.refresh())
const s = computed(() => { void store.st.tick; return store.last.value })

function valueOf(m: Metric): string {
    const x = s.value
    switch (m) {
        case 'cpu': return pct(x?.cpu?.total)
        case 'ram': return x?.memory?.total ? pct((x.memory.total - x.memory.available) * 100 / x.memory.total) : '–'
        case 'gpu': return x?.gpu?.length ? pct(Math.max(...x.gpu.map(g => g.total))) : '–'
        case 'disk': return x?.disks ? rate(x.disks.reduce((a, d) => a + d.read + d.write, 0)) : '–'
        case 'net': return x?.network ? rate(x.network.reduce((a, n) => a + n.received + n.sent, 0)) : '–'
        case 'self': return x?.self ? `${x.self.cpu.toFixed(1)}% · ${bytes(x.self.priv, 0)}` : '–'
    }
}
// CHANGED (1.3.1): GEM Shell's tooltip (v-gex-tooltip: its text changes in place each second; the browser's title
// flashed on each change), the figures as its detail
const toolTip = computed(() => {
    const x = s.value
    if (store.st.state !== 'ready' || !x) return { content: 'GEM Monitor', detail: 'Click: details · Right-click: what to show' }
    const lines: string[] = []
    if (x.cpu) lines.push(`CPU ${pct(x.cpu.total)} (${x.cpu.cores.length} cores)`)
    if (x.memory) lines.push(`Memory ${bytes(x.memory.total - x.memory.available)} of ${bytes(x.memory.total)}`)
    lines.push('Click: details · Right-click: what to show')
    return { content: 'GEM Monitor', detail: lines.join('\n') }
})

// The toolbar's numbers need their own sets (the detail view adds its own while open)
let releaseToolbar: (() => void) | null = null
watch(() => context.value === 'toolbar' ? shown.value.map(m => SET_OF[m]).join(',') : '', sets => {
    releaseToolbar?.()
    releaseToolbar = sets ? store.need(sets.split(',') as MonitorSet[]) : null
}, { immediate: true })

/** Right-click on the toolbar button: what it shows (this copy only). */
async function configure() {
    const anchor = toolBtn.value
    if (!anchor) return
    const items = [
        ...METRICS.map(m => ({ id: m, label: `${shown.value.includes(m) ? '✓ ' : ' '}${({ cpu: 'Processor', ram: 'Memory', gpu: 'Graphics card', disk: 'Disks', net: 'Network', self: 'GEM Shell itself' } as Record<Metric, string>)[m]}` })),
        { id: 'cores', label: `${toolbar.value.cores ? '✓ ' : ' '}The cores, one bar each`, disabled: !shown.value.includes('cpu') },
    ]
    const id = await ui.menu(anchor, items, { label: 'Show in the toolbar' })
    if (!id) return
    if (id === 'cores') { saveView({ toolbar: { ...toolbar.value, cores: !toolbar.value.cores } }); return }
    const m = id as Metric
    const next = shown.value.includes(m) ? shown.value.filter(x => x !== m) : METRICS.filter(x => x === m || shown.value.includes(x))
    saveView({ toolbar: { ...toolbar.value, show: next.length ? next : ['cpu'] } })
}

// ── The detail view: a popover, pinned as a window ─────────────────────────

const popOpen = ref(false)
const pinned = ref(false)
let pop: WidgetPopoverHandle | null = null
let win: WidgetWindowHandle | null = null

function windowProps() {
    return { store, recorder: rec, mode: 'window', interval, onInterval: setRefresh, background, onBackground: setBackground }
}

function toggleDetail() {
    if (store.st.state === 'declined') { store.retry(); return }
    if (win?.open) { win.show(); return }
    if (pop) { pop.close(); return }
    const anchor = toolBtn.value
    if (!anchor) return
    const h = ui.openPopover({
        anchor, component: DetailView,
        props: { store, recorder: rec, mode: 'popover', interval, onInterval: setRefresh, onPin: pin, background, onBackground: setBackground },
        placement: 'below', maxWidth: 640, maxHeight: 640, style: { padding: 0, radius: 8 },
        onClose: () => { pop = null; popOpen.value = false },
    })
    if (!h) return
    pop = h
    popOpen.value = true
}

function pin() {
    const h = ui.openWindow?.({
        component: DetailView, props: windowProps(), title: 'Details', width: 600, height: 640,
        resizable: true, remember: 'detail', anchor: toolBtn.value ?? undefined,
        onClose: () => { win = null; pinned.value = false },
    })
    if (!h) {
        void ui.snack({ id: 'gem-monitor', text: 'Click GEM Monitor\'s button, then 📌 right away to pin it.', dedupe: 'replace', timeoutMs: 5000 })
        return
    }
    win = h
    pinned.value = true
    pop?.close()
}

onMounted(() => { if (store.st.state === 'idle') void store.init() })
onBeforeUnmount(() => {
    releaseToolbar?.()
    pop?.close()
    win?.close()
    live.leave()
})
</script>

<style skin>
/* GEM Monitor's look, what a skin changes (1.2.0, 2026-12-01; 1.3.0: the skin API's new words, GEM Shell's
   claude/skin-api-pain-points-design.md): its colours, the brass gauge's, and its surfaces (the details' panel and
   cards, the tiles, the bars, buttons, fields, menus, the cores, the recording bar). Its layout stays in monitor.css,
   which reads these colours as --my-*. The details wear it in a popover or a window too. 1.4.0 (2026-12-02, GEM Shell's
   conversion standard): its regular buttons and fields are GEM Shell's (untagged); every small button, the page dots,
   the table's rows and sorted heading, the tiles while arranged are slots here (were painted by monitor.css). */
@colours monitor "GEM Monitor" at(.gm-widget, .gm-detail) {
    base "Background (details)": fill theme(bg);
    card "Cards and tiles": fill theme(surface2);
    text "Text": theme(fg) on(card);
    edge "Lines": decor theme(border) on(card);
    accent "Highlight": control theme(accent) on(card);
    frozen "Frozen list": decor #7cc4ff on(card);
    page "A page's colour": data;   /* 1.3.1: a colour from data: each tile page's own, the one its user picked */
}
/* The graphs' series (the processor's is the highlight): its own colours, the same in every theme */
@colours graphs "Graphs" {
    memory "Memory": decor #b07ee8 on(card);
    graphics "Graphics card, idle cores": decor #6fc28b on(card);
    disks "Disks, busy cores": decor #e0a84a on(card);
    network "Network": decor #e36f8f on(card);
    hot "Very busy, recording": decor #e05a47 on(card);
}
/* The valve gauge (its bezel, dial, ticks, red zone and needle) */
@colours gauge "Gauge" at(.gm-gauge) {
    brass-light "Brass, lit": decor #f3dc9a;
    brass "Brass": decor #c49a3f;
    brass-dark "Brass, shadow": decor #6e4f18;
    face-light "Dial": fill #f6f0e1;
    face-dark "Dial, edge": fill #d9ceb4;
    ticks "Ticks and figures": decor #3b2f1c on(face-light);
    red-zone "Red zone": decor #c0392b on(face-light);
    needle "Needle": decor #d9472b on(face-light);
}

/* Its slots: what the Skins page calls them, and the states they can be in */
@slot panel "Details";
@slot bar "Top bar";
@slot card "Cards (details)";
@slot tile "Tiles" states(dragging "Being moved");
@slot table-head "Table headings" states(sorted "Sorted by");
@slot row "Table rows" states(followed "Followed");
@slot tiles "Tile area" states(arranging "Arranging");
@slot banner "Notice";
@slot rec-bar "Recording bar" states(recording "Recording", done "Recorded");
@slot measure "A graph's measure";
@slot core "Cores (track)";
@slot core-fill "Cores (load)" states(warm "Busy (60 %)", hot "Very busy (90 %)");
@slot tool-button "Toolbar button" states(open "Details open");
@slot icon-button "Small buttons" states(on "Turned on");
@slot icon-button.record "Record button";
@slot icon-button.stop "Stop button";
@slot icon-button.freeze "Freeze button";
@slot icon-button.clock "Recording clock" states(done "Waiting to be saved");
@slot icon-button.remove "Remove a tile";
@slot icon-button.follow "Follow a program";
@slot page-step "Page dots";
@slot page-step.small "Page dots (figures)";
@slot page "Page buttons" states(current "Shown");
@slot page-dot "Page colour dots" states(filled "Filled");
@slot menu "Menus";
@slot menu-item "Menu items" states(pointed "Pointed at");

/* ── The details ── */
panel { background-color: var(--my-base); }
bar { border-bottom: 1px solid var(--my-edge); }
card {
    background-color: mix(var(--my-card) 80%, transparent);
    border: 1px solid var(--my-edge);
    border-radius: 8px;
}
table-head { background-color: var(--my-base); border-bottom: 1px solid var(--my-edge); font-weight: 600; color: mix(var(--my-text) 60%, transparent); }
table-head:sorted { color: var(--my-text); }
row:hover { -gem-tint: mix(var(--my-text) 5%, transparent); }   /* a tint: a followed row keeps its colour under the pointer */
row:followed { background-color: mix(var(--my-disks) 12%, transparent); }
banner {
    background-color: mix(var(--my-disks) 14%, transparent);
    border: 1px solid mix(var(--my-disks) 40%, transparent);
    border-radius: 8px;
}
rec-bar { border-bottom: 1px solid var(--my-edge); }
rec-bar:recording { background-color: mix(var(--my-hot) 12%, transparent); }
rec-bar:done { background-color: mix(var(--my-graphics) 12%, transparent); }
measure {
    background-color: mix(var(--my-base) 88%, transparent);
    border: 1px solid var(--my-edge);
    border-radius: 6px;
}

/* ── The tile pages' buttons, each in its page's colour (var(--my-page): a colour from data, set on each button) ── */
page { border-radius: 10px; }
page:hover { color: var(--my-text); -gem-tint: mix(var(--my-text) 8%, transparent); }
page:current {
    color: var(--my-text);
    background-color: mix(var(--my-page) 18%, transparent);
    border-color: mix(var(--my-page) 60%, transparent);
}
page-dot { border: 1.5px solid var(--my-page); }
page-dot:filled { background-color: var(--my-page); }

/* ── The tiles ── */
tile {
    background-color: mix(var(--my-card) 80%, transparent);
    border: 1px solid var(--my-edge);
    border-radius: 9px;
    transition: box-shadow 150ms ease;
}
tile:dragging { box-shadow: 0 6px 18px #00000066; }
tile:arranging { border-style: dashed; border-color: mix(var(--my-accent) 55%, transparent); }   /* 1.4.0: was an inner dashed outline */

/* ── The cores (one bar each) ── */
core { background-color: mix(var(--my-text) 12%, transparent); }
core-fill { background-color: var(--my-graphics); }
core-fill:warm { background-color: var(--my-disks); }
core-fill:hot { background-color: var(--my-hot); }

/* ── Buttons, fields, menus. Hover is a tint: it blends with every other state (an open toolbar button stays open
      under the pointer, a lit one stays lit) ── */
tool-button { border-radius: 7px; }
tool-button:hover { -gem-tint: mix(var(--my-text) 9%, transparent); }
tool-button:open {
    background-color: mix(var(--my-accent) 18%, transparent);
    border-color: mix(var(--my-accent) 45%, transparent);
}
icon-button { color: mix(var(--my-text) 60%, transparent); border-radius: 6px; }
icon-button:hover { color: var(--my-text); -gem-tint: mix(var(--my-text) 9%, transparent); }
icon-button:on { color: var(--my-text); background-color: mix(var(--my-accent) 25%, transparent); }
/* the small buttons that have their own colour: each is the small button's look with its colour on top */
icon-button.record { color: var(--my-hot); }
icon-button.stop:hover { color: #ffffff; background-color: mix(var(--my-hot) 90%, #000000); }
icon-button.freeze:selected { color: var(--my-frozen); background-color: mix(var(--my-frozen) 16%, transparent); }
icon-button.clock { color: mix(var(--my-hot) 85%, #ffffff); font-weight: 600; }
icon-button.clock:done { color: var(--my-graphics); }
icon-button:disabled { opacity: 30%; }
icon-button.remove { color: var(--my-text); background-color: mix(var(--my-base) 85%, transparent); border-radius: 50%; }
icon-button.remove:hover { background-color: mix(var(--my-hot) 90%, #000000); }
icon-button.follow:hover { color: var(--my-disks); }
icon-button.follow:selected { color: var(--my-disks); }

/* ── The page dots (a button each, the dot a decoration): checked is the page shown ── */
page-step::before { content: ""; width: 7px; height: 7px; -gem-anchor: center; border: 2px solid mix(var(--my-text) 60%, transparent); border-radius: 50%; }
page-step:hover::before { border-color: var(--my-text); }
page-step:checked::before { background-color: var(--my-accent); border-color: var(--my-accent); }
page-step.small::before { width: 5px; height: 5px; border-width: 1px; }
page-step.small:checked::before { background-color: var(--my-text); border-color: var(--my-text); }
menu {
    background-color: var(--my-card);
    border: 1px solid var(--my-edge);
    border-radius: 8px;
    box-shadow: 0 8px 24px #00000073;
}
menu-item { border-radius: 5px; }
menu-item:pointed { background-color: mix(var(--my-accent) 24%, transparent); }
menu-item:focus-visible { background-color: mix(var(--my-accent) 24%, transparent); }
</style>
