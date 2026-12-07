<script setup lang="ts">
import type { Ear } from '../ears'

defineProps<{
  dateLabel: string
  edition: number
  sourceCount: number
  refreshing: boolean
  /** NEW (0.20.0): the ears beside the nameplate (the weather, the sports); none: the nameplate alone */
  leftEar?: Ear | null
  rightEar?: Ear | null
}>()

const emit = defineEmits<{
  (event: 'sources', anchor: HTMLElement): void
  (event: 'refresh'): void
  /** 0.20.0: an ear clicked (the weather: find the reader's city or change it; the sports: the scores) */
  (event: 'ear', side: 'left' | 'right', anchor: HTMLElement): void
}>()

/** 0.20.1: with the ear itself (the team picker opens beside it) */
function ear(side: 'left' | 'right', event: MouseEvent): void {
  if (event.currentTarget instanceof HTMLElement) emit('ear', side, event.currentTarget)
}

function sources(event: MouseEvent): void {
  if (event.currentTarget instanceof HTMLElement) emit('sources', event.currentTarget)
}
</script>

<template>
  <header class="masthead" data-gem-skin="masthead">
    <div class="masthead-meta">
      <span>{{ dateLabel }}</span>
      <span>Edition No. {{ edition }}</span>
    </div>
    <div class="masthead-row">
      <div class="masthead-side">
        <button v-if="leftEar" class="masthead-ear" data-gem-skin="ear" type="button" v-gex-tooltip="leftEar.title ?? ''" @click="ear('left', $event)">
          <span class="ear-kicker">{{ leftEar.kicker }}</span>
          <span v-for="(text, i) in (leftEar.lines ?? [leftEar.line])" :key="i" class="ear-line">{{ text }}</span>
          <span v-if="leftEar.detail" class="ear-detail">{{ leftEar.detail }}</span>
        </button>
        <button class="masthead-action" data-gem-skin="link" type="button" @click="sources">Sources · {{ sourceCount }}</button>
      </div>
      <h1 data-gem-skin="nameplate" :data-gem-state="refreshing ? 'printing' : undefined">The GEM Bugle</h1>
      <div class="masthead-side masthead-side-right">
        <button v-if="rightEar" class="masthead-ear" data-gem-skin="ear" type="button" v-gex-tooltip="rightEar.title ?? ''" @click="ear('right', $event)">
          <span class="ear-kicker">{{ rightEar.kicker }}</span>
          <span v-for="(text, i) in (rightEar.lines ?? [rightEar.line])" :key="i" class="ear-line">{{ text }}</span>
          <span v-if="rightEar.detail" class="ear-detail">{{ rightEar.detail }}</span>
        </button>
        <button class="masthead-action" data-gem-skin="link" type="button" :disabled="refreshing" @click="emit('refresh')">
          {{ refreshing ? 'Printing…' : 'Refresh' }}
        </button>
      </div>
    </div>
    <p class="masthead-motto">A personal daily paper · assembled locally</p>
  </header>
</template>
