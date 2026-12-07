<!--
  NEW (0.27.0, 2026-12-07): the scan's card in GEM Shell's operations tray (entry.ts `jobs.scan`), shown while the Game
  Shop is off screen and still looking for games. The host frames it (title, Open, Stop: Stop ends the scan; what was
  found so far stays on the shelves). It follows the worker's messages, from the cell first.
-->
<script setup lang="ts">
import { computed, inject, onBeforeUnmount, ref } from 'vue'
import type { WidgetSdk } from 'gexplorer/widgets'
import { SCAN_JOB, SCAN_PROGRESS_CELL, type ScanMessage, type ScanProgressNote } from './scan-job'

const sdk = inject<WidgetSdk>('widgetSdk')
const saved = sdk?.lifecycle?.().persistRef<ScanProgressNote | null>(SCAN_PROGRESS_CELL, null, { transient: true })
const progress = ref<ScanProgressNote | null>(saved?.value ?? null)
const games = ref(0)
const off = sdk?.jobs?.().current(SCAN_JOB)?.worker?.onMessage(raw => {
  const m = raw as ScanMessage
  if (m.t === 'partial') { progress.value = m.progress; games.value = m.scan.games.length }
})
onBeforeUnmount(() => off?.())
const stage = computed(() => progress.value?.stage ?? 0)
const stages = computed(() => progress.value?.stages ?? 7)
const percent = computed(() => Math.min(100, (stage.value / stages.value) * 100))
</script>

<template>
  <div class="glc">
    <div class="glc-row">
      <span>{{ progress?.store ? `Looking in ${progress.store}` : 'Looking for games' }}</span>
      <span class="glc-count">{{ stage }} of {{ stages }}</span>
    </div>
    <div class="glc-bar" role="progressbar" :aria-valuenow="stage" aria-valuemin="0" :aria-valuemax="stages"><div class="glc-fill" :style="{ width: percent + '%' }"></div></div>
    <small class="glc-note">{{ games ? `${games} ${games === 1 ? 'game' : 'games'} found so far · ` : '' }}Stop: what's found stays on the shelves</small>
  </div>
</template>

<style scoped>
.glc { display:flex; flex-direction:column; gap:5px; min-width:0; font-size:12px; }
.glc-row { display:flex; align-items:baseline; gap:8px; opacity:.9; }
.glc-count { margin-left:auto; font-size:11px; font-variant-numeric:tabular-nums; opacity:.7; }
.glc-bar { height:3px; overflow:hidden; border-radius:2px; background:var(--gex-op-bar-bg, rgba(255,255,255,.12)); }
.glc-fill { height:100%; background:var(--gex-accent, #4ea1ff); transition:width 200ms linear; }
.glc-note { font-size:10px; opacity:.55; }
@media (prefers-reduced-motion: reduce) { .glc-fill { transition:none; } }
</style>
