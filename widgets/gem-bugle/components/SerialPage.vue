<script setup lang="ts">
import { computed, inject, ref } from 'vue'
import { useFlowSheet, type FlowSheet } from '../flow-vue'
import type { FlowBlock } from '../flow'
import type { PictureOf } from '../images'
import { instalmentPieces, type SerialDoc, type SerialPiece } from '../serial'
import { VIEW_PICTURE, type ViewPicture } from '../viewer'

// 0.18.0 (design batch B): the daily serial on the page flow, like the section pages: the Bugle draws one copy hidden
// ('measure') a page's size, its one column holding the instalment (its title box, then its headings, paragraphs and
// illustrations), measured and packed into columns; each visible page ('show') draws its columns, two when wide.
// The title box: the book, "Instalment 3 of 19", the earlier instalments (a missed day waits), and the credit.
// An illustration opens large on a click (PictureViewer).

export type SerialBlock = FlowBlock & ({ kind: 'title' } | { kind: 'piece'; piece: SerialPiece } | { kind: 'end' })

const props = defineProps<{
  mode: 'measure' | 'show'
  doc?: SerialDoc
  /** the instalment shown (0-based) and today's */
  index: number
  today: number
  columns?: FlowSheet<SerialBlock>['pages']
  wide?: boolean
  picture: PictureOf
}>()

const emit = defineEmits<{
  (event: 'sheet', sheet: FlowSheet<SerialBlock>): void
  (event: 'show', index: number): void
  (event: 'open-url', url: string, title: string): void
}>()

const view = inject<ViewPicture | null>(VIEW_PICTURE, null)
const area = ref<HTMLElement | null>(null)
/** The measured column (measure mode's only one) */
function setArea(el: unknown): void {
  if (props.mode === 'measure') area.value = (el as HTMLElement | null) ?? null
}
const measured = computed<SerialBlock[]>(() => {
  const doc = props.doc
  if (props.mode !== 'measure' || !doc || props.index < 0) return []
  const prefix = `${doc.id}:${props.index}`
  return [
    { key: `${prefix}:title`, kind: 'title', keepWithNext: true },
    ...instalmentPieces(doc, props.index).map((piece, n): SerialBlock => ({ key: `${prefix}:${n}`, kind: 'piece', piece, keepWithNext: piece.k === 'h' })),
    { key: `${prefix}:end`, kind: 'end' },
  ]
})
useFlowSheet<SerialBlock>({
  area,
  name: 'serial',
  enabled: () => props.mode === 'measure',
  maxPages: 12,
  blocks: () => measured.value,
  onSheet: sheet => emit('sheet', sheet),
})

const shownColumns = computed(() => props.mode === 'measure' ? [measured.value.map(block => ({ block, continued: false }))] : (props.columns ?? []))
const alone = computed(() => props.mode === 'show' && props.wide && shownColumns.value.length === 1)
const count = computed(() => props.doc?.cuts.length ?? 0)

function openPicture(event: MouseEvent, piece: SerialPiece): void {
  if (!view || !piece.src) return
  view(event.currentTarget as HTMLElement, props.picture(piece.src, 640), piece.t || props.doc?.title, piece.t || undefined)
}
</script>

<template>
  <div class="section-page desk-flow serial-flow" :class="{ 'section-alone': alone }" data-gem-skin="serial">
    <div v-for="(column, c) in shownColumns" :key="c" :ref="c === 0 ? setArea : undefined" class="news-desk desk-col serial-col">
      <template v-for="slot in column" :key="slot.block.key">
        <header v-if="slot.block.kind === 'title'" class="serial-title" :data-flow-key="slot.block.key">
          <span class="section-kicker" data-gem-skin="kicker">The daily serial</span>
          <h2>{{ doc?.title }}</h2>
          <p class="serial-byline">by {{ doc?.author }} · Instalment {{ index + 1 }} of {{ count }}<template v-if="index < today"> · from {{ today - index === 1 ? 'yesterday' : `${today - index} days ago` }}</template></p>
          <p class="chess-actions serial-nav">
            <button type="button" :disabled="index <= 0" @click="emit('show', index - 1)">Instalment {{ index }}</button>
            <button v-if="index < today" type="button" @click="emit('show', today)">Today’s instalment</button>
          </p>
        </header>
        <template v-else-if="slot.block.kind === 'piece'">
          <h3 v-if="slot.block.piece.k === 'h'" class="serial-heading" :data-flow-key="slot.block.key">{{ slot.block.piece.t }}</h3>
          <figure v-else-if="slot.block.piece.k === 'img'" class="serial-picture" :data-flow-key="slot.block.key" data-gem-skin="story-picture" :data-gem-state="['loading', 'failed'].includes(picture(slot.block.piece.src, 640).state) ? picture(slot.block.piece.src, 640).state : undefined">
            <div class="serial-picture-frame">
              <img v-if="picture(slot.block.piece.src, 640).src" data-gem-skin="story-photo" :src="picture(slot.block.piece.src, 640).src" :alt="slot.block.piece.t" :class="{ 'picture-opens': !!view }" @click="openPicture($event, slot.block.piece)">
              <span v-else class="funnies-wait">{{ picture(slot.block.piece.src, 640).state === 'loading' ? 'Loading the illustration…' : 'Illustration unavailable' }}</span>
            </div>
            <figcaption v-if="slot.block.piece.t">{{ slot.block.piece.t }}</figcaption>
          </figure>
          <p v-else class="serial-p" :class="{ 'serial-cont': slot.block.piece.k === 'c' }" :data-flow-key="slot.block.key">{{ slot.block.piece.t }}</p>
        </template>
        <p v-else-if="slot.block.kind === 'end' && doc" class="serial-credit" :data-flow-key="slot.block.key">
          <template v-if="index === count - 1">The end. The next book starts tomorrow. </template><template v-else-if="index < today">Continued in instalment {{ index + 2 }}. </template><template v-else>To be continued tomorrow. </template>
          Public domain, from Project Gutenberg’s eBook #{{ doc.id }} ·
          <a :href="`https://www.gutenberg.org/ebooks/${doc.id}`" @click.prevent="emit('open-url', `https://www.gutenberg.org/ebooks/${doc.id}`, doc.title)">About this book</a>
        </p>
      </template>
    </div>
  </div>
</template>
