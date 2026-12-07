<!--
  NEW (0.27.0, 2026-12-07): stocking the shelves' card in GEM Shell's operations tray (entry.ts `jobs.stock`), shown
  while the Game Shop is off screen and still making its box art (useGameArt.ts). The host frames it (title, Open,
  Stop: Stop drops the pictures still to make; they're made when their boxes next show). It reads the art's cells.
-->
<script setup lang="ts">
import { computed, inject, ref } from 'vue'
import type { WidgetSdk } from 'gexplorer/widgets'
import { STOCK_MADE_CELL, STOCK_REMAINING_CELL } from './useGameArt'

const sdk = inject<WidgetSdk>('widgetSdk')
const life = sdk?.lifecycle?.()
const made = life?.persistRef<number>(STOCK_MADE_CELL, 0, { transient: true }) ?? ref(0)
const remaining = life?.persistRef<number>(STOCK_REMAINING_CELL, 0, { transient: true }) ?? ref(0)
const total = computed(() => made.value + remaining.value)
const percent = computed(() => total.value ? Math.min(100, (made.value / total.value) * 100) : 0)
</script>

<template>
  <div class="glc">
    <div class="glc-row">
      <span>Putting the boxes on the shelves</span>
      <span class="glc-count">{{ made }} of {{ total }}</span>
    </div>
    <div class="glc-bar" role="progressbar" :aria-valuenow="made" aria-valuemin="0" :aria-valuemax="total"><div class="glc-fill" :style="{ width: percent + '%' }"></div></div>
    <small class="glc-note">Box art from this computer and the web · Stop: the rest when you next open the shop</small>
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
