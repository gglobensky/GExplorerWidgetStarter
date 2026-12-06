<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  getDrives,
  startRename,
  type DriveSnapshot,
  type DriveStats,
  type FsVolumeInfo,
  type WidgetSdk,
  type WidgetMenuItemMessage,
  useGemContext,
} from 'gexplorer/widgets'
import {
  chooseDensity,
  DENSITY_BOXES,
  deviceText,
  finiteNumber,
  formatBytes,
  specText,
  usagePercent,
  usageTone as toneForPercent,
  type DriveDensity,
} from './drives'

type Placement = {
  context: 'grid' | 'sidebar' | 'toolbar' | 'embedded' | 'dialog'
  layout?: string
  size?: { cols?: number; rows?: number; width?: number; height?: number; fit?: { width?: number; height?: number } }
  phase?: 'active' | 'idle'
}

const props = defineProps<{
  sourceId?: string
  config?: { data?: any; view?: any; [key: string]: any }
  theme?: Record<string, string>
  placement?: Placement
}>()

// NEW (0.10.0, 2026-11-30; GEM Shell's claude/widget-contract-refactor-design.md): GEM Shell's context, the single
// source of truth for where Drives is (place, box) and the variant its skin chose (bars)
const ctx = useGemContext()
const sdk = inject<WidgetSdk>('widgetSdk')
const fsDriveStats = sdk?.fsDriveStats
const lifecycle = sdk?.lifecycle?.()
const ui = sdk?.ui?.()

const drives = ref<DriveSnapshot[]>(getDrives())
const stats = ref(new Map<string, DriveStats>())
const refreshing = ref(false)
const cleanups: Array<() => void> = []
let refreshGeneration = 0

function isEmpty(drive: DriveSnapshot): boolean {
  return drive.media === 'none'
}

function statFor(drive: DriveSnapshot): DriveStats | undefined {
  return stats.value.get(drive.root)
}

function usageTone(drive: DriveSnapshot): 'normal' | 'warning' | 'critical' | 'unknown' {
  return toneForPercent(usagePercent(statFor(drive)))
}

function usageWidth(drive: DriveSnapshot): string {
  return `${usagePercent(statFor(drive)) ?? 0}%`
}

function capacityText(drive: DriveSnapshot): string {
  const stat = statFor(drive)
  const percent = usagePercent(stat)
  if (!stat || percent === null || !finiteNumber(stat.free)) return 'Capacity unavailable'
  return `${formatBytes(stat.free)} free · ${percent}% used`
}

function driveDetail(drive: DriveSnapshot): string {
  if (isEmpty(drive)) return 'No disc'
  const stat = statFor(drive)
  if (stat?.error) return `Capacity unavailable: ${stat.error}`
  if (!stat) return refreshing.value ? 'Reading capacity…' : 'Capacity unavailable'
  const percent = usagePercent(stat)
  if (percent === null || !finiteNumber(stat.free) || !finiteNumber(stat.total)) return 'Capacity unavailable'
  return `${formatBytes(stat.free)} free of ${formatBytes(stat.total)} · ${percent}% used${drive.fsType ? ` · ${drive.fsType}` : ''}`
}

function driveTooltip(drive: DriveSnapshot) {
  return { content: drive.display, detail: driveDetail(drive) }
}

function driveAriaLabel(drive: DriveSnapshot): string {
  const action = isEmpty(drive) ? '' : '. Open drive'
  return `${drive.display}. ${driveDetail(drive)}${action}`
}

function navTo(drive: DriveSnapshot): void {
  if (!isEmpty(drive) && drive.root) void sdk?.navigate?.(drive.root)
}

// ── 0.7.0: a drive's menu, F2, Alt+Enter (GEM Shell 2026-11-13, drive properties) ───────────────────
const rootEl = ref<HTMLElement | null>(null)

/** The drive the user is on: the focused one, else the one right-clicked or clicked last. */
let lastRoot: string | null = null
function remember(root: string): void { lastRoot = root }
function focusedRoot(): string | null {
  const el = document.activeElement as HTMLElement | null
  const own = el && rootEl.value?.contains(el) ? el.closest<HTMLElement>('[data-drive-root]') : null
  return own?.dataset.driveRoot ?? lastRoot
}
function driveOf(root: string | null): DriveSnapshot | undefined {
  return root ? drives.value.find(d => d.root === root) : undefined
}

/** Right-click: the drive's menu (its own items, then GEM Shell's Copy path / Properties). */
function onDriveMenu(drive: DriveSnapshot, e: MouseEvent): void {
  lastRoot = drive.root
  if (!ui?.contextMenu) return
  e.preventDefault()
  void ui.contextMenu(e, {
    context: 'drive',
    ref: drive.root,
    selection: [drive.root],
    states: isEmpty(drive) ? ['no-media'] : [],
    widgetConfig: props.config,
  })
}

/** One of this widget's menu items was chosen (the host calls it: defineExpose below). */
async function onMenuItem(m: WidgetMenuItemMessage): Promise<void> {
  const drive = driveOf(m.ref ?? null)
  if (!drive) return
  switch (m.itemId) {
    case 'open': navTo(drive); break
    case 'open-tab': if (!isEmpty(drive)) void sdk?.navigate?.(drive.root, { newTab: true }); break
    case 'rename': await renameDrive(drive); break
    default: console.warn('[drives] unknown menu item', m.itemId)
  }
}

/** One of entry.ts's commands (the host runs it while this widget has the user's focus). */
function onCommand(id: string): void {
  const drive = driveOf(focusedRoot())
  if (!drive) return
  if (id === 'rename') void renameDrive(drive)
  else if (id === 'properties') void ui?.showProperties?.([drive.root])
}

function snack(text: string): void {
  void ui?.snack?.({ id: 'drives-rename', text, timeoutMs: 6000, dedupe: 'replace' })
}

/** The drive's name shown in this density (the full one, or the letter alone when space is short). */
function labelElOf(root: string): HTMLElement | null {
  const item = rootEl.value?.querySelector<HTMLElement>(`[data-drive-root="${CSS.escape(root)}"]`)
  if (!item) return null
  const shown = [...item.querySelectorAll<HTMLElement>('.drive-label')].find(el => el.getClientRects().length > 0)
  return shown ?? item
}

/**
 * Renames the drive in place (F2, the menu's Rename): its name becomes editable where it is shown; Enter keeps
 * it. GEM Shell asks once for the drive itself (its name only) and offers "Retry as administrator" if Windows
 * refuses. Checked against its file system's rules as you type.
 */
async function renameDrive(drive: DriveSnapshot): Promise<void> {
  if (isEmpty(drive)) return
  if (!sdk?.fsVolumeInfo || !sdk.fsSetVolumeLabel) { snack('Renaming drives needs a newer GEM Shell.'); return }
  const info = await sdk.fsVolumeInfo(drive.root).catch((err: any) => {
    snack(`Couldn't read ${drive.name}: ${err?.message ?? err}`)
    return null
  })
  if (!info) return
  if (!info.canLabel || !info.labelRules) { snack(`${drive.name} can't be renamed (a disc, a network share, or not ready).`); return }
  const rules = info.labelRules
  const el = labelElOf(drive.root)
  if (!el) return
  await startRename(el, {
    widgetId: props.sourceId,
    value: info.label ?? '',
    selectAll: true,
    validate: (v: string) => {
      const s = v.trim()
      if (s.length > rules.maxLength) return `At most ${rules.maxLength} characters on ${info.fileSystem ?? 'this file system'}.`
      const bad = [...s].find(c => rules.forbidden.includes(c) || c.charCodeAt(0) < 32)
      return bad ? `A drive name can't contain ${bad.charCodeAt(0) < 32 ? 'control characters' : bad}.` : null
    },
    onCommit: async (name: string) => {
      if (name.trim() === (info.label ?? '')) return
      try {
        await sdk.fsSetVolumeLabel!(drive.root, name)   // drives:changed brings the new name (reloadDrives)
      } catch (err: any) {
        if (err?.code === 'E_CANCELLED') return
        snack(err?.code === 'E_PERMISSION'
          ? `${drive.name} wasn't renamed: the permission was not granted.`
          : `${drive.name} wasn't renamed: ${err?.message ?? err}`)
      }
    },
  })
}

// ── 0.8.0: the detailed density (a roomy card): what sdk.fsVolumeInfo says of each drive ─────────────────────────────
// Read once per drive while a card is detailed, again when the drives change (drives:changed: a drive renamed, plugged,
// formatted). Not with the capacity every minute: it asks the OS for more (the partition, the device).
const volumes = ref(new Map<string, FsVolumeInfo | null>())
const reading = new Set<string>()
let volumeGeneration = 0

async function loadVolumes(): Promise<void> {
  if (density.value !== 'detailed' || !sdk?.fsVolumeInfo) return
  const generation = volumeGeneration
  for (const drive of drives.value) {
    if (isEmpty(drive) || !drive.root || volumes.value.has(drive.root) || reading.has(drive.root)) continue
    reading.add(drive.root)
    const info = await sdk.fsVolumeInfo(drive.root).catch(() => null)
    reading.delete(drive.root)
    if (generation !== volumeGeneration) return
    volumes.value = new Map(volumes.value).set(drive.root, info)
  }
}

function volumeOf(drive: DriveSnapshot): FsVolumeInfo | null {
  return volumes.value.get(drive.root) ?? null
}

/** "NTFS · GPT · NVMe SSD" (the file system alone until the volume is read). */
function specLine(drive: DriveSnapshot): string {
  const info = volumeOf(drive)
  return info ? specText(info) : (drive.fsType ?? '')
}

function deviceLine(drive: DriveSnapshot): string {
  const info = volumeOf(drive)
  return info ? deviceText(info) ?? '' : ''
}

/** "112 GB free of 931 GB". */
function capacityOfText(drive: DriveSnapshot): string {
  const stat = statFor(drive)
  if (!stat || !finiteNumber(stat.free) || !finiteNumber(stat.total)) return refreshing.value ? 'Reading capacity…' : 'Capacity unavailable'
  return `${formatBytes(stat.free)} free of ${formatBytes(stat.total)}`
}

/** The donut's used arc (its circle is 100 long). */
function ringDash(drive: DriveSnapshot): string {
  return `${usagePercent(statFor(drive)) ?? 0} 100`
}

/** Read the current drives and discard stats belonging to drives that disappeared. */
function reloadDrives(): void {
  volumeGeneration++
  volumes.value = new Map()   // 0.8.0: read again (loadVolumes, on the drives' change)
  reading.clear()
  drives.value = getDrives()
  const roots = new Set(drives.value.map(drive => drive.root))
  stats.value = new Map([...stats.value].filter(([root]) => roots.has(root)))
  void refreshStats()
}

/** Capacity changes do not raise the drive-list topic, so refresh lightly while visible. */
async function refreshStats(): Promise<void> {
  const generation = ++refreshGeneration
  const roots = drives.value
    .filter(drive => drive.media === 'present')
    .map(drive => drive.root)
    .filter(Boolean)

  if (!roots.length || !fsDriveStats) {
    stats.value = new Map()
    refreshing.value = false
    return
  }

  refreshing.value = true
  try {
    const list = await fsDriveStats(roots)
    if (generation !== refreshGeneration) return
    stats.value = new Map(list.map(stat => [stat.root, stat]))
  } catch (error) {
    if (generation !== refreshGeneration) return
    console.warn('[drives] capacity refresh failed', error)
  } finally {
    if (generation === refreshGeneration) refreshing.value = false
  }
}

// CHANGED (0.10.0): GEM Shell's context (a window shows it as the grid does)
const context = computed(() => ctx.place === 'window' ? 'grid' : ctx.place)

/** Modern config is under view; the flat keys keep shipped/older placements compatible. */
const view = computed<Record<string, any>>(() => ({
  ...(props.config ?? {}),
  ...(props.config?.view ?? {}),
}))

const showFsType = computed(() => view.value.showFsType !== false)
const showCapacity = computed(() => view.value.showCapacity !== false)
// 0.7.5 (2026-11-14): the box "as at 100 %" text: the densities' sizes are at 100 %, so at large text a box picks the
// density of a smaller one. CHANGED (0.10.0): GEM Shell's context's box (was placement.size.fit)
const boxWidth = computed(() => ctx.box.width)
const boxHeight = computed(() => ctx.box.height)

const density = computed<DriveDensity>(() => chooseDensity(
  context.value,
  boxWidth.value,
  boxHeight.value,
  drives.value.length,
))

const gap = computed(() => density.value === 'micro' ? 3 : DENSITY_BOXES[density.value].gap)

const columns = computed(() => {
  const count = Math.max(1, drives.value.length)
  if (context.value === 'sidebar' || context.value === 'dialog') return 1   // 0.7.3: the file dialog as the sidebar
  if (context.value === 'toolbar') return count
  if (view.value.layout === 'list') return 1

  const minWidth = density.value === 'micro' ? 46 : DENSITY_BOXES[density.value].minWidth
  // 0.7.8: the cards share the box less the widget's padding (as chooseDensity counts it)
  const padding = density.value === 'micro' ? 3 : DENSITY_BOXES[density.value].padding
  const automatic = boxWidth.value
    ? Math.max(1, Math.floor((boxWidth.value - 2 * padding + gap.value) / (minWidth + gap.value)))
    : 3   // 0.10.3: outside GEM Shell (a preview: no box), three (was placement.size.cols)
  const preference = finiteNumber(view.value.columns) && view.value.columns > 0
    ? Math.floor(view.value.columns)
    : count
  return Math.max(1, Math.min(count, automatic, preference))
})

const rows = computed(() => Math.ceil(Math.max(1, drives.value.length) / columns.value))
const listStyle = computed(() => ({
  '--drive-columns': String(columns.value),
  '--drive-rows': String(rows.value),
  '--drive-gap': `${gap.value}px`,
}))

// 0.8.0: the volumes are read when a card becomes detailed, and for drives that appear
watch([density, drives], () => void loadVolumes())

onMounted(() => {
  void refreshStats()
  void loadVolumes()
  const stopHost = sdk?.onHostChange?.('drives', reloadDrives)
  if (stopHost) cleanups.push(stopHost)

  if (lifecycle) {
    cleanups.push(
      lifecycle.keepInterval(() => void refreshStats(), 60_000),
      lifecycle.onResume(() => void refreshStats()),
    )
  } else {
    const timer = window.setInterval(() => void refreshStats(), 60_000)
    cleanups.push(() => window.clearInterval(timer))
  }
})

onBeforeUnmount(() => {
  refreshGeneration++
  volumeGeneration++
  for (const cleanup of cleanups.splice(0)) cleanup()
})

defineExpose({ onMenuItem, onCommand })
</script>

<template>
  <section
    ref="rootEl"
    class="drives-widget"
    :class="[
      `context-${context}`,
      `density-${density}`,
    ]"
    aria-label="Drives"
  >
    <div v-if="!drives.length" class="empty-state">No drives found</div>

    <div v-else class="drive-list" :style="listStyle">
      <button
        v-for="drive in drives"
        :key="drive.root"
        type="button"
        class="drive-item"
        data-gem-skin="card"
        :data-drive-root="drive.root"
        :class="[
          `usage-${usageTone(drive)}`,
          { empty: isEmpty(drive) },
        ]"
        :aria-disabled="isEmpty(drive) || undefined"
        :aria-label="driveAriaLabel(drive)"
        v-gex-tooltip="driveTooltip(drive)"
        @click="remember(drive.root); navTo(drive)"
        @auxclick="e => { if (e.button === 1) navTo(drive) }"
        @contextmenu="e => onDriveMenu(drive, e)"
        @focus="remember(drive.root)"
        @mousedown.middle.prevent
      >
        <!-- 0.8.0: detailed: a donut of the space used beside the name, the spec, the device and the capacity -->
        <span v-if="density === 'detailed'" class="detail-grid">
          <span
            v-if="!isEmpty(drive)"
            class="usage-ring"
            data-gem-part="usage"
            :role="usagePercent(statFor(drive)) !== null ? 'progressbar' : undefined"
            :aria-label="`${drive.display} space used`"
            :aria-valuemin="usagePercent(statFor(drive)) !== null ? 0 : undefined"
            :aria-valuemax="usagePercent(statFor(drive)) !== null ? 100 : undefined"
            :aria-valuenow="usagePercent(statFor(drive)) ?? undefined"
          >
            <svg viewBox="0 0 36 36" aria-hidden="true">
              <circle class="ring-track" cx="18" cy="18" r="15.9155" />
              <!-- 0.10.0: the skin's variant "Bar colours" (bars), the chosen one only -->
              <circle v-if="ctx.variant.bars === 'one-colour'" class="ring-fill" cx="18" cy="18" r="15.9155" :stroke-dasharray="ringDash(drive)" />
              <circle v-else class="ring-fill ring-fill-tone" cx="18" cy="18" r="15.9155" :stroke-dasharray="ringDash(drive)" />
            </svg>
            <span class="ring-percent" data-gem-skin="ring-percent">{{ usagePercent(statFor(drive)) ?? '—' }}<small v-if="usagePercent(statFor(drive)) !== null">%</small></span>
          </span>
          <span class="drive-heading">
            <span class="drive-label drive-label-full" data-gem-skin="drive-name">{{ drive.display }}</span>
          </span>
          <span v-if="isEmpty(drive)" class="drive-status" data-gem-skin="drive-detail">No disc</span>
          <template v-else>
            <span v-if="showCapacity" class="capacity-text" data-gem-skin="drive-detail">{{ capacityOfText(drive) }}</span>
            <span v-if="showFsType && specLine(drive)" class="drive-spec" data-gem-skin="drive-spec">{{ specLine(drive) }}</span>
            <span v-if="deviceLine(drive)" class="drive-device" data-gem-skin="drive-device">{{ deviceLine(drive) }}</span>
          </template>
        </span>

        <template v-else>
        <span class="drive-heading">
          <span class="drive-label drive-label-full" data-gem-skin="drive-name">{{ drive.display }}</span>
          <span class="drive-label drive-label-short" data-gem-skin="drive-name">{{ drive.name }}</span>
          <span v-if="showFsType && drive.fsType" class="drive-fs" data-gem-skin="drive-format">{{ drive.fsType }}</span>
          <span v-if="!isEmpty(drive) && usagePercent(statFor(drive)) !== null" class="drive-percent" data-gem-skin="drive-percent">
            {{ usagePercent(statFor(drive)) }}%
          </span>
        </span>

        <span v-if="isEmpty(drive)" class="drive-status" data-gem-skin="drive-detail">No disc</span>

        <template v-else-if="showCapacity">
          <span
            class="usage-bar"
            data-gem-part="usage"
            :role="usagePercent(statFor(drive)) !== null ? 'progressbar' : undefined"
            :aria-label="`${drive.display} space used`"
            :aria-valuemin="usagePercent(statFor(drive)) !== null ? 0 : undefined"
            :aria-valuemax="usagePercent(statFor(drive)) !== null ? 100 : undefined"
            :aria-valuenow="usagePercent(statFor(drive)) ?? undefined"
          >
            <!-- 0.10.0: the skin's variant "Bar colours" (bars, the ring's too), the chosen one only -->
            <span v-if="ctx.variant.bars === 'one-colour'" class="usage-fill" :style="{ width: usageWidth(drive) }" />
            <span v-else class="usage-fill usage-fill-tone" :style="{ width: usageWidth(drive) }" />
          </span>
          <span class="capacity-text" data-gem-skin="drive-detail">{{ capacityText(drive) }}</span>
        </template>
        </template>
      </button>
    </div>
  </section>
</template>

<style scoped>
.drives-widget {
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  box-sizing: border-box;
  padding: 8px;
  color: var(--gex-fg);
  container-type: size;
  overflow: hidden;
}

.drive-list {
  display: grid;
  grid-template-columns: repeat(var(--drive-columns), minmax(0, 1fr));
  grid-template-rows: repeat(var(--drive-rows), minmax(0, 1fr));
  gap: var(--drive-gap);
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
}

.drive-item {
  appearance: none;
  display: flex;
  flex-direction: column;
  justify-content: safe center;   /* 0.7.8: if it ever overflows, the bottom goes, never the name */
  gap: 6px;
  min-width: 0;
  min-height: 0;
  padding: 10px 11px;
  box-sizing: border-box;
  overflow: hidden;
  /* 0.9.0: the card's look (fill, border colour, hover, press, an empty drive's) is its default skin's (0.10.0: the
     skin block at the end of this file).
     Kept here: the border's width (the densities count it: drives.ts DENSITY_BOXES), the corners (per density) */
  border: 1px solid transparent;
  border-radius: var(--radius-md, 8px);
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: var(--gex-cursor-link, pointer);   /* 0.7.1: one click opens it (GEM Shell's cursor handle) */
}

.drive-item.empty {
  cursor: var(--gex-cursor-default, default);   /* 0.9.0: its faded look: the skin's disabled state (aria-disabled) */
}

.drive-heading {
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
}

/* 0.7.8: a fixed line height, so a card's height doesn't depend on the theme's font (drives.ts DENSITY_BOXES) */
.drive-heading,
.capacity-text,
.drive-status {
  line-height: 1.25;
}

.drive-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;   /* 0.9.1: its weight, the default skin's (slot drive-name) */
}

.drive-label-short {
  display: none;
}

.drive-fs {
  flex: 0 0 auto;
  margin-left: auto;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 10px;   /* 0.9.1: its case and its fade, the default skin's (drive-format) */
}

.drive-percent {
  display: none;
  flex: 0 0 auto;
  margin-left: auto;
  font-size: 11px;   /* 0.9.1: its figures and fade, the default skin's (drive-percent) */
}

.usage-bar {
  display: block;
  flex: 0 0 auto;
  width: 100%;
  height: 6px;
  overflow: hidden;
  border-radius: 999px;
  /* 0.7.6: customizable (0.10.0: the skin block's @colours usage; 0.10.3: no fallbacks, GEM Shell always sets them) */
  background: var(--my-usage-track);
}

.usage-fill {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--my-usage-fill);
  transition: width 240ms ease, background-color 160ms ease;
}

/* CHANGED (0.9.0): by space used, the skin's "Bar colours" version (was the colorByUsage setting) */
.usage-normal .usage-fill-tone {
  background: var(--my-usage-normal);
}

.usage-warning .usage-fill-tone {
  background: var(--my-usage-warning);
}

.usage-critical .usage-fill-tone {
  background: var(--my-usage-critical);
}

.capacity-text,
.drive-status {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11px;   /* 0.9.1: its figures and fade, the default skin's (drive-detail) */
}

.empty-state {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  min-height: calc(var(--gex-px, 1px) * 32);
  opacity: 0.65;
  font-size: 12px;
}

.density-compact {
  padding: 5px;
}

.density-compact .drive-item {
  gap: 4px;
  padding: 6px 8px;
  border-radius: var(--radius-sm, 6px);
}

.density-compact .drive-label-full,
.density-compact .drive-percent {
  display: block;
}

.density-compact .drive-fs,
.density-compact .capacity-text {
  display: none;
}

.density-compact .usage-bar {
  height: 4px;
}

.density-micro {
  padding: 3px;
}

.density-micro .drive-item {
  gap: 3px;
  padding: 4px 5px;
  border-radius: 5px;
}

.density-micro .drive-label-full,
.density-micro .drive-fs,
.density-micro .capacity-text,
.density-micro .drive-status {
  display: none;
}

.density-micro .drive-label-short,
.density-micro .drive-percent {
  display: block;
}

.density-micro .drive-label {
  font-size: 11px;
}

.density-micro .drive-percent {
  font-size: 10px;
}

.density-micro .usage-bar {
  height: 3px;
}

/* 0.7.3: GEM Shell's file dialog shows it as in the sidebar */
.context-sidebar,
.context-dialog {
  height: auto;
  padding: 5px 6px;
  overflow: visible;
  container-type: inline-size;
}

.context-sidebar .drive-list,
.context-dialog .drive-list {
  height: auto;
  grid-template-rows: none;
  grid-auto-rows: minmax(calc(var(--gex-px, 1px) * 38), auto);
}

.context-sidebar .drive-item,
.context-dialog .drive-item {
  min-height: calc(var(--gex-px, 1px) * 38);
}

.context-toolbar {
  padding: 3px 5px;
}

.context-toolbar .drive-item {
  gap: 3px;
  padding-block: 3px;   /* 0.9.0: its fill is the skin's, as in every placement */
}

.context-toolbar.density-expanded .capacity-text,
.context-toolbar.density-expanded .drive-fs {
  display: none;
}

.context-toolbar.density-expanded .drive-percent {
  display: block;
}

.context-toolbar.density-compact .drive-label-full {
  display: none;
}

.context-toolbar.density-compact .drive-label-short {
  display: block;
}

.context-toolbar.density-micro .drive-percent {
  display: none;
}

/* ── 0.8.0: detailed ─────────────────────────────────────────────────────────────────────────────────────────────
   A card of medium width: the donut beside the name and the capacity, the spec and the device under them, full width.
   A wide card (its content 236 px or more): the donut beside all four lines. drives.ts DENSITY_BOXES.detailed. */
.density-detailed .drive-item {
  padding: 10px 12px;
}

/* the grid is inside the card: the card is the container its queries measure */
.detail-grid {
  display: grid;
  width: 100%;
  height: 100%;
  min-width: 0;
  grid-template-columns: auto minmax(0, 1fr);
  grid-template-areas:
    "ring name"
    "ring cap"
    "spec spec"
    "dev  dev";
  align-content: center;
  align-items: center;
  column-gap: 10px;
  row-gap: 4px;
}

.density-detailed .drive-heading { grid-area: name; align-self: end; }
.density-detailed .capacity-text,
.density-detailed .drive-status { grid-area: cap; align-self: start; }
.density-detailed .drive-spec { grid-area: spec; }
.density-detailed .drive-device { grid-area: dev; }

.usage-ring {
  grid-area: ring;
  position: relative;
  width: 44px;
  aspect-ratio: 1;
  display: grid;
  place-items: center;
}

@container (min-width: 236px) {
  .detail-grid {
    grid-template-areas:
      "ring name"
      "ring spec"
      "ring dev"
      "ring cap";
    column-gap: 12px;
  }

  .density-detailed .drive-heading,
  .density-detailed .capacity-text,
  .density-detailed .drive-status { align-self: center; }

  .density-detailed .usage-ring {
    width: min(72px, 100cqh);
  }
}

.usage-ring svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);   /* the used arc starts at the top */
}

.ring-track,
.ring-fill {
  fill: none;
  stroke-width: 4;
}

.ring-track {
  stroke: var(--my-usage-track);
}

.ring-fill {
  stroke: var(--my-usage-fill);
  stroke-linecap: round;
  transition: stroke-dasharray 240ms ease, stroke 160ms ease;
}

/* CHANGED (0.9.0): by space used, the skin's "Bar colours" version */
.usage-normal .ring-fill-tone {
  stroke: var(--my-usage-normal);
}

.usage-warning .ring-fill-tone {
  stroke: var(--my-usage-warning);
}

.usage-critical .ring-fill-tone {
  stroke: var(--my-usage-critical);
}

.ring-percent {
  position: relative;
  font-size: 12px;   /* 0.9.1: its weight and figures, the default skin's (ring-percent) */
  line-height: 1;
}

.ring-percent small {
  font-size: 8px;
  font-weight: 500;
  opacity: 0.75;
}

.drive-spec,
.drive-device {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11px;
  line-height: 1.25;
}

/* 0.9.1: .drive-spec's and .drive-device's fades, the default skin's (drive-spec, drive-device) */

/* 0.10.3 (GEM Shell's sweep, 2026-12-05): the container queries below are kept on purpose. They measure each card's
   own box in real pixels to see whether its text fits at the current text size (a safety net), not the widget's box
   for a layout choice (that is GEM Shell's context: chooseDensity, columns). */
/* 0.7.8: the safety net in the grid: a card too short for its capacity line (very large text, a squeezed box) shows
   the percentage in its heading, as compact does, rather than half a line */
.context-grid .drive-item,
.context-embedded .drive-item {
  container-type: size;
}

/* the card's content box: 16.25 name + 6 + 6 bar + 6 + 13.75 capacity = 48 */
@container (max-height: 47.5px) {
  .density-expanded .capacity-text,
  .density-expanded .drive-fs {
    display: none;
  }

  .density-expanded .drive-percent {
    display: block;
  }
}

/* 0.8.0: a detailed card squeezed (large text): the device line goes first, then the spec. Content heights: medium
   44 + 2 × 17.75 = 79.5, without the device 61.75; wide 16.25 + 3 × 17.75 = 69.5, without the device 51.75 */
@container (max-width: 235.9px) and (max-height: 79px) {
  .density-detailed .drive-device { display: none; }
}

@container (max-width: 235.9px) and (max-height: 61px) {
  .density-detailed .drive-spec { display: none; }
}

@container (min-width: 236px) and (max-height: 69px) {
  .density-detailed .drive-device { display: none; }
}

@container (min-width: 236px) and (max-height: 51px) {
  .density-detailed .drive-spec { display: none; }
}

@media (prefers-reduced-motion: reduce) {
  .ring-fill,
  .usage-fill {
    transition: none;
  }
}
</style>

<style skin>
/* 0.10.0 (2026-11-30): Drives' look, what a skin changes (was skin.css and entry.ts's customize). Its layout, sizes
   and the densities stay in the scoped style above. */

/* Its slots: what the Skins page calls them, and the states they can be in (written once; was on each tag) */
@slot card "Drive card";
@slot ring-percent "Ring's percentage";
@slot drive-name "Drive name";
@slot drive-detail "Capacity and status";
@slot drive-spec "Specification";
@slot drive-device "Device";
@slot drive-format "File system";
@slot drive-percent "Space used (%)";
@variant bars "Bar colours": by-space-used "By space used", one-colour "One colour";

/* The usage bar's and ring's colours (data-gem-part="usage": Customize a part on a bar). The fills are drawn in the
   scoped style, under v-if on the variant: each says the option it counts with (when). */
@colours usage "Usage bar" {
    usage-fill "Fill (one colour)": decor theme(accent) on(usage-track) when(bars one-colour);
    usage-normal "Fill, by space used: plenty left": decor theme(success) on(usage-track) when(bars by-space-used);
    usage-warning "Fill, by space used: above 75 %": decor theme(warning) on(usage-track) when(bars by-space-used);
    usage-critical "Fill, by space used: above 90 %": decor theme(danger) on(usage-track) when(bars by-space-used);
    usage-track "Track": theme(surface3);
}

card {
    background-color: theme(surface2);
    border: 1px solid theme(border);
    /* 0.10.1 (GEM Shell's motion, F5): the colours quick, the lift a little slower */
    transition: background-color 120ms ease, border-color 120ms ease, translate 180ms ease-out;
}
card:hover {
    background-color: theme(surface3);
    border-color: mix(theme(accent) 55%, theme(border));
    translate: 0 -1px;   /* 0.10.1: a small lift */
}
card:active { translate: 0 1px; }
/* 0.10.3: the keyboard's focus (was the scoped style's) */
card:focus-visible { box-shadow: inset 0px 0px 0px 2px theme(accent); }   /* inside the card, as it was */
/* An empty drive (no disc): faded, and still under the hover and the press */
card:disabled {
    opacity: 58%;
    background-color: theme(surface2);
    border-color: theme(border);
    translate: none;
}

/* Its text: sizes stay the widget's; weight, case, figures and how faded each line is, here */
drive-name { font-weight: 650; }
drive-format { text-transform: uppercase; opacity: 60%; }
drive-percent { font-variant-numeric: tabular-nums; opacity: 78%; }
drive-detail { font-variant-numeric: tabular-nums; opacity: 70%; }
ring-percent { font-weight: 650; font-variant-numeric: tabular-nums; }
drive-spec { opacity: 85%; }
drive-device { opacity: 60%; }
</style>
