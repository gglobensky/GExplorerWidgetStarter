<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import ChessBoard from './ChessBoard.vue'
import { inCheck, outcome, play, replay, START, type ChessGame, type Side } from '../chess-play'

// 0.7.0 (design batch B): a game against the Bugle (js-chess-engine, MIT), kept between sessions (the moves, in the
// parent's lifecycle cell). The Bugle thinks after the page has drawn "Thinking…". Two strengths: the engine runs on
// GEM Shell's page, and its level 3 holds it for 1 to 3.5 s in a middlegame (measured), level 2 for at most ~0.3 s.
// 0.15.0: the engine thinks in a worker (GEM Shell's sdk.workers(): the parent's think()), so the board stays
// responsive and the stronger opponents come back; where GEM Shell has no workers, it thinks on the page (1 and 2 only).
const props = defineProps<{
  game: ChessGame
  /** The Bugle's reply at a level (UCI), or null when the game is over. */
  think: (fen: string, level: ChessGame['level']) => Promise<string | null>
  /** Strong and Expert (levels 3 and 4): only off the page */
  strong: boolean
}>()
const emit = defineEmits<{ (event: 'update:game', value: ChessGame): void }>()

const ALL_LEVELS = [{ value: 1, label: 'Casual' }, { value: 2, label: 'Club player' }, { value: 3, label: 'Strong' }, { value: 4, label: 'Expert' }] as const
const LEVELS = computed(() => ALL_LEVELS.filter(l => props.strong || l.value <= 2))
/** A saved game at a level this GEM Shell can't offer plays at Club player */
const level = computed<ChessGame['level']>(() => props.strong ? props.game.level : (Math.min(props.game.level, 2) as 1 | 2))
const thinkingFailed = ref('')
const thinking = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

const position = computed(() => replay(START, props.game.moves))
const over = computed(() => outcome(position.value.fen))
const toMove = computed(() => position.value.fen.split(' ')[1] as Side)
const status = computed(() => {
  const o = over.value
  if (o === 'checkmate') return toMove.value === props.game.player ? 'Checkmate. The Bugle wins this one.' : 'Checkmate. You win!'
  if (o === 'stalemate') return 'Stalemate: a draw.'
  if (o === 'draw') return 'A draw.'
  if (thinking.value) return 'The Bugle is thinking…'
  if (thinkingFailed.value) return thinkingFailed.value
  const check = inCheck(position.value.fen) ? 'Check. ' : ''
  return toMove.value === props.game.player ? `${check}Your move.` : `${check}The Bugle’s move.`
})

function update(patch: Partial<ChessGame>): void {
  emit('update:game', { ...props.game, ...patch })
}

function move(from: string, to: string): void {
  const done = play(position.value.fen, from, to)
  if (done) update({ moves: [...props.game.moves, done.uci] })
}

let asked = 0
function reply(): void {
  clearTimeout(timer)
  if (over.value || toMove.value === props.game.player) return
  thinking.value = true
  thinkingFailed.value = ''
  const ask = ++asked
  // A moment first: "Thinking…" is on screen before an engine on the page holds it
  timer = setTimeout(async () => {
    const fen = position.value.fen
    try {
      const uci = await props.think(fen, level.value)
      if (ask !== asked || fen !== position.value.fen) return
      thinking.value = false
      if (uci) update({ moves: [...props.game.moves, uci] })
    } catch (cause) {
      if (ask !== asked) return
      thinking.value = false
      thinkingFailed.value = 'The Bugle couldn’t find a move. Take back, or try again with a new game.'
      console.warn('[gem-bugle] the engine', cause)
    }
  }, 30)
}

function newGame(player: Side): void {
  clearTimeout(timer)
  asked++
  thinking.value = false
  thinkingFailed.value = ''
  update({ player, moves: [] })
}

/** Back to the reader's last move (theirs and the Bugle's reply). */
function takeBack(): void {
  if (thinking.value) return
  const moves = [...props.game.moves]
  moves.pop()
  if (moves.length && (moves.length % 2 === 0 ? 'w' : 'b') !== props.game.player) moves.pop()
  thinkingFailed.value = ''
  update({ moves })
}

watch(() => [props.game.moves.length, props.game.player], reply, { immediate: true })
onBeforeUnmount(() => { clearTimeout(timer); asked++ })
</script>

<template>
  <section class="chess-card chess-game" aria-labelledby="bugle-game-title" data-gem-skin="chess-card">
    <header>
      <div>
        <span class="section-kicker" data-gem-skin="kicker">A game against the Bugle</span>
        <h2 id="bugle-game-title">Chess</h2>
      </div>
      <label class="chess-level">Opponent
        <select :value="level" :disabled="thinking" @change="update({ level: Math.min(4, Math.max(1, Number(($event.target as HTMLSelectElement).value) || 1)) as ChessGame['level'] })">
          <option v-for="l in LEVELS" :key="l.value" :value="l.value">{{ l.label }}</option>
        </select>
      </label>
    </header>
    <ChessBoard
      :fen="position.fen"
      :orientation="game.player"
      :mover="!over && !thinking && toMove === game.player ? game.player : undefined"
      :last="position.last"
      :check="inCheck(position.fen)"
      @move="move"
    />
    <p class="chess-status" aria-live="polite">{{ status }}</p>
    <div class="chess-actions">
      <button type="button" :disabled="thinking || !game.moves.length" @click="takeBack">Take back</button>
      <button type="button" :disabled="thinking" @click="newGame('w')">New game as White</button>
      <button type="button" :disabled="thinking" @click="newGame('b')">New game as Black</button>
    </div>
  </section>
</template>
