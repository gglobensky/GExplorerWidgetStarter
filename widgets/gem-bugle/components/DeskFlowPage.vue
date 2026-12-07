<script setup lang="ts">
import { computed, ref } from 'vue'
import DeskBlocks from './DeskBlocks.vue'
import { useFlowSheet, type FlowSheet } from '../flow-vue'
import { deskBlocks, type Desk, type DeskBlock } from '../deskflow'
import type { BugleItem } from '../model'
import type { PictureOf } from '../images'

// 0.14.0 (Guillaume, 2026-12-06): the section pages, and the clippings, on the page flow. The Bugle draws one copy
// hidden ('measure') a page's size: its one column holds every block, measured and packed into columns (a sheet); each
// visible page ('show') draws its columns, two when wide. A page with one column's worth centres it (0.13.3's rule,
// now the flow's). Replaces SectionPage's FitList, which left out what didn't fit.
const props = defineProps<{
  mode: 'measure' | 'show'
  desks?: Desk[]
  columns?: FlowSheet<DeskBlock>['pages']
  /** show: two columns to a page (wide) */
  wide?: boolean
  picture: PictureOf
  maxColumns: number
}>()

const emit = defineEmits<{
  (event: 'open', item: BugleItem): void
  (event: 'unclip', item: BugleItem): void
  (event: 'sheet', sheet: FlowSheet<DeskBlock>): void
}>()

const area = ref<HTMLElement | null>(null)
const measured = computed<DeskBlock[]>(() => props.mode === 'measure' ? deskBlocks(props.desks ?? []) : [])
useFlowSheet<DeskBlock>({
  area,
  name: 'desks',
  enabled: () => props.mode === 'measure',
  maxPages: props.maxColumns,
  blocks: () => measured.value,
  onSheet: sheet => emit('sheet', sheet),
})

const shownColumns = computed(() => props.mode === 'measure' ? [measured.value.map(block => ({ block, continued: false }))] : (props.columns ?? []))
const alone = computed(() => props.mode === 'show' && props.wide && shownColumns.value.length === 1)
</script>

<template>
  <div class="section-page desk-flow" :class="{ 'section-alone': alone }">
    <div v-if="mode === 'measure'" ref="area" class="news-desk desk-col">
      <DeskBlocks :column="shownColumns[0] ?? []" :picture="picture" measuring />
    </div>
    <template v-else>
      <div v-for="(column, index) in shownColumns" :key="index" class="news-desk desk-col" data-gem-skin="news-desk">
        <DeskBlocks :column="column" :picture="picture" @open="emit('open', $event)" @unclip="emit('unclip', $event)" />
      </div>
    </template>
  </div>
</template>
