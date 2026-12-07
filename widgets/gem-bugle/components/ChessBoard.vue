<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { squares, targets, type Side } from '../chess-play'

// 0.7.0: a chess board (chess.js's rules): choose a piece of the side that may move, its legal squares are marked,
// choose one. Seen from `orientation`'s side; the last move and a king in check are marked.
const props = defineProps<{
  fen: string
  orientation: Side
  /** The side the reader moves now (none: the board only shows). */
  mover?: Side
  last?: { from: string; to: string }
  check?: boolean
}>()
const emit = defineEmits<{ (event: 'move', from: string, to: string): void }>()

const selected = ref('')
watch(() => props.fen, () => { selected.value = '' })

const cells = computed(() => {
  const all = squares(props.fen)
  return props.orientation === 'w' ? all : [...all].reverse()
})
const marked = computed(() => new Set(selected.value ? targets(props.fen, selected.value) : []))
const checkedKing = computed(() => {
  if (!props.check) return ''
  const side = props.fen.split(' ')[1] as Side
  return squares(props.fen).find(c => c.piece?.type === 'k' && c.piece.color === side)?.square ?? ''
})

// The filled set for both sides (coloured by CSS); U+FE0E asks for the text form (♟ is an emoji on Windows otherwise)
const GLYPHS: Record<string, string> = { k: '♚\uFE0E', q: '♛\uFE0E', r: '♜\uFE0E', b: '♝\uFE0E', n: '♞\uFE0E', p: '♟\uFE0E' }
const NAMES: Record<string, string> = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' }

function dark(square: string): boolean {
  return ('abcdefgh'.indexOf(square[0]) + Number(square[1])) % 2 === 1
}

function choose(square: string, color?: Side): void {
  if (!props.mover) return
  if (selected.value && marked.value.has(square)) {
    emit('move', selected.value, square)
    selected.value = ''
    return
  }
  selected.value = color === props.mover && selected.value !== square ? square : ''
}
</script>

<template>
  <div class="chess-board" role="grid" data-gem-skin="chess-board" :aria-label="`Chess board, seen from ${orientation === 'w' ? 'White' : 'Black'}`">
    <button
      v-for="cell in cells"
      :key="cell.square"
      type="button"
      class="chess-square"
      :class="{
        dark: dark(cell.square),
        selected: selected === cell.square,
        target: marked.has(cell.square),
        last: last && (last.from === cell.square || last.to === cell.square),
        check: checkedKing === cell.square,
      }"
      data-gem-skin="chess-square"
      :data-gem-state="[dark(cell.square) && 'dark', marked.has(cell.square) && 'target', last && (last.from === cell.square || last.to === cell.square) && 'last', checkedKing === cell.square && 'check'].filter(Boolean).join(' ') || undefined"
      :aria-label="cell.piece ? `${cell.square}, ${cell.piece.color === 'w' ? 'white' : 'black'} ${NAMES[cell.piece.type]}` : `${cell.square}, empty`"
      :aria-pressed="selected === cell.square"
      @click="choose(cell.square, cell.piece?.color)"
    ><span v-if="cell.piece?.color === 'w'" class="chess-piece piece-white" data-gem-skin="chess-piece.white">{{ GLYPHS[cell.piece.type] }}</span><span v-else-if="cell.piece" class="chess-piece piece-black" data-gem-skin="chess-piece.black">{{ GLYPHS[cell.piece.type] }}</span></button>
  </div>
</template>
