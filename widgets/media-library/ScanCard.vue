<!--
  NEW (0.21.0, 2026-12-07): the media folders' scan's card in GEM Shell's operations tray (entry.ts `jobs.scan`), shown
  while the Video Club is off screen and still scanning. The host frames it (title, Open, Stop: Stop ends the scan; what
  was found stays on the shelves until the next scan). It follows the worker's messages, from the cell first.
-->
<script setup lang="ts">
import { computed, inject, onBeforeUnmount, ref } from 'vue'
import type { WidgetSdk } from 'gexplorer/widgets'
import type { ScanProgress } from './scanner'
import { SCAN_JOB, SCAN_PROGRESS_CELL, scanLine, type ScanMessage } from './scan-job'

const sdk = inject<WidgetSdk>('widgetSdk')
const saved = sdk?.lifecycle?.().persistRef<ScanProgress | null>(SCAN_PROGRESS_CELL, null, { transient: true })
const progress = ref<ScanProgress | null>(saved?.value ?? null)
const off = sdk?.jobs?.().current(SCAN_JOB)?.worker?.onMessage(raw => {
  const m = raw as ScanMessage
  if (m.t === 'step') progress.value = m.progress
})
onBeforeUnmount(() => off?.())
const line = computed(() => scanLine(progress.value))
const percent = computed(() => line.value.total ? Math.min(100, ((line.value.done ?? 0) / line.value.total) * 100) : 0)
</script>

<template>
  <div class="mtc">
    <div class="mtc-row">
      <span class="mtc-title" v-gex-tooltip="progress?.current || ''">{{ line.text }}</span>
      <span v-if="line.total" class="mtc-count">{{ (line.done ?? 0).toLocaleString() }} of {{ line.total.toLocaleString() }}</span>
    </div>
    <!-- Searching the folders: how many there are isn't known yet, so no bar (the count of videos found says it) -->
    <div v-if="line.total" class="mtc-bar" role="progressbar" :aria-valuenow="line.done ?? 0" aria-valuemin="0" :aria-valuemax="line.total"><div class="mtc-fill" :style="{ width: percent + '%' }"></div></div>
    <small class="mtc-note">Your media folders · Stop keeps what's found on the shelves</small>
  </div>
</template>

<style scoped>
.mtc { display:flex; flex-direction:column; gap:5px; min-width:0; font-size:12px; }
.mtc-row { display:flex; align-items:baseline; gap:8px; min-width:0; }
.mtc-title { overflow:hidden; opacity:.9; text-overflow:ellipsis; white-space:nowrap; }
.mtc-count { flex:0 0 auto; margin-left:auto; font-size:11px; font-variant-numeric:tabular-nums; opacity:.7; }
.mtc-bar { height:3px; overflow:hidden; border-radius:2px; background:var(--gex-op-bar-bg, rgba(255,255,255,.12)); }
.mtc-fill { height:100%; background:var(--gex-accent, #4ea1ff); transition:width 200ms linear; }
.mtc-note { font-size:10px; opacity:.55; }
@media (prefers-reduced-motion: reduce) { .mtc-fill { transition:none; } }
</style>
