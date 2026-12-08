<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ChessBoard from './ChessBoard.vue'
import { useMomentWhen } from '../motion'
import { inCheck, judge, replay, turn } from '../chess-play'
import type { LichessDailyPuzzle } from '../features/providers/lichess'

// 0.7.0 (Guillaume: "the chess is a bit weird, it's like a single move"): the rules are chess.js's (only legal moves,
// their squares marked), any move that mates counts (not only Lichess' one), the side to play and the last move shown,
// and the reply is played on the board after each right move.
const props = defineProps<{ puzzle: LichessDailyPuzzle; progress: number }>()
const emit = defineEmits<{ (event: 'update:progress', value: number): void; (event: 'open'): void }>()

const feedback = ref('')
watch(() => props.puzzle.id, () => { feedback.value = '' })

const position = computed(() => replay(props.puzzle.fen, props.puzzle.solution.slice(0, props.progress)))
const side = computed(() => turn(props.puzzle.fen))
const solved = computed(() => props.progress >= props.puzzle.solution.length)
// 0.27.0: the card glows a moment when the puzzle is just solved (the skin's chess-card:solved)
// 0.28.0: the moment GEM Shell holds (the skin's chess-card:solved)
const cardEl = ref<HTMLElement | null>(null)
useMomentWhen(() => solved.value, 'solved', cardEl)
const theme = computed(() => props.puzzle.themes
  .filter(value => !['short', 'long', 'middlegame', 'endgame', 'opening', 'veryLong', 'oneMove'].includes(value))
  .slice(0, 2)
  .map(value => value.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase())
  .join(' · '))
const moves = computed(() => Math.ceil(props.puzzle.solution.length / 2))

function move(from: string, to: string): void {
  if (solved.value) return
  const verdict = judge(position.value.fen, from, to, props.puzzle.solution[props.progress] ?? '').verdict
  if (verdict === 'illegal') return
  if (verdict === 'wrong') { feedback.value = 'Not this one. Look again.'; return }
  if (verdict === 'mate') {
    emit('update:progress', props.puzzle.solution.length)
    feedback.value = 'Checkmate — another way to win it.'
    return
  }
  const next = Math.min(props.puzzle.solution.length, props.progress + 2)
  emit('update:progress', next)
  feedback.value = next >= props.puzzle.solution.length ? 'Solved — a fine combination.' : 'Right. The reply is on the board.'
}
</script>

<template>
  <section class="chess-card" aria-labelledby="bugle-chess-title" data-gem-skin="chess-card" ref="cardEl">
    <header>
      <div>
        <span class="section-kicker" data-gem-skin="kicker">From Lichess</span>
        <h2 id="bugle-chess-title">Daily chess</h2>
      </div>
      <button type="button" @click="emit('open')">Open original</button>
    </header>
    <div class="chess-meta">
      <span><b>{{ side === 'w' ? 'White' : 'Black' }} to play</b> · {{ moves === 1 ? 'one move' : `${moves} moves` }}</span>
      <span v-if="puzzle.rating">Rated {{ puzzle.rating }}</span>
      <span v-if="theme">{{ theme }}</span>
    </div>
    <ChessBoard
      :fen="position.fen"
      :orientation="side"
      :mover="solved ? undefined : side"
      :last="position.last"
      :check="inCheck(position.fen)"
      @move="move"
    />
    <p class="chess-status" aria-live="polite">{{ solved ? (feedback || 'Solved — a fine combination.') : feedback || 'Choose a piece, then where it goes.' }}</p>
  </section>
</template>
