<!--
  NEW (0.23.0, 2026-12-07; claude/gem-bugle-features-design.md E2): the reader's Lichess correspondence games, on the
  chess page under the account line. A list (the reader's move first: the opponent, whose move, the time left); one
  opened shows its board from the reader's side, its exact position read from Lichess. A move is chosen on the board,
  then SENT (Send · Undo): a slip never reaches a real game; a pawn on the last rank asks which piece. Lichess's fair
  play: no help of any kind here (the Bugle's engine plays only its own game).
-->
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ChessBoard from './ChessBoard.vue'
import { inCheck, play, playUci, type Played } from '../chess-play'
import { timeLeft, type LichessDoc, type LichessGame } from '../lichess'

const props = defineProps<{
  doc?: LichessDoc
  busy: boolean
  error: string
  /** The game's exact position (Lichess's export), or null */
  position: (gameId: string) => Promise<{ fen: string; last?: { from: string; to: string } } | null>
  /** The reader's move: null when Lichess took it, else why not */
  send: (gameId: string, uci: string) => Promise<string | null>
}>()
const emit = defineEmits<{ (event: 'refresh'): void; (event: 'open', url: string): void }>()

const openId = ref('')
const board = ref<{ fen: string; last?: { from: string; to: string } } | null>(null)
const pending = ref<Played | null>(null)
const sending = ref(false)
const note = ref('')

const games = computed(() => props.doc?.games ?? [])
const game = computed(() => games.value.find(g => g.id === openId.value))
/** The move chosen promotes a pawn: which piece (a queen at first) */
const promoting = computed(() => !!pending.value?.san.includes('='))

/** The opened game's position: from Lichess's export (castling and en passant rights), else the list's */
async function openGame(g: LichessGame): Promise<void> {
  if (openId.value === g.id) { openId.value = ''; return }
  openId.value = g.id
  pending.value = null
  note.value = ''
  board.value = { fen: g.fen, ...(g.last ? { last: g.last } : {}) }
  const exact = await props.position(g.id)
  if (exact && openId.value === g.id) board.value = exact
}

// The list refreshed: an opened game that moved on (the opponent replied) is read again
watch(() => game.value?.fen, async (fen, before) => {
  const id = openId.value
  if (!fen || !before || fen === before || pending.value || sending.value) return
  const exact = await props.position(id)
  if (openId.value === id && !pending.value) board.value = exact ?? { fen, ...(game.value?.last ? { last: game.value.last } : {}) }
})

function choose(from: string, to: string): void {
  if (!board.value || !game.value?.myTurn) return
  const done = play(board.value.fen, from, to)
  if (done) { pending.value = done; note.value = '' }
}

function promote(piece: 'q' | 'r' | 'b' | 'n'): void {
  if (!pending.value || !board.value) return
  const again = playUci(board.value.fen, `${pending.value.from}${pending.value.to}${piece}`)
  if (again) pending.value = again
}

async function sendPending(): Promise<void> {
  const g = game.value, m = pending.value
  if (!g || !m || sending.value) return
  sending.value = true
  note.value = ''
  try {
    const refused = await props.send(g.id, m.uci)
    if (refused) { note.value = refused; return }
    board.value = { fen: m.fen, last: { from: m.from, to: m.to } }
    pending.value = null
    note.value = `Sent ${m.san}. Their move now.`
    emit('refresh')
  } finally {
    sending.value = false
  }
}

const shown = computed(() => pending.value ? { fen: pending.value.fen, last: { from: pending.value.from, to: pending.value.to } } : board.value)
</script>

<template>
  <section class="lichess-games" aria-label="Your Lichess games">
    <header class="lichess-games-head">
      <h3>Your correspondence games</h3>
      <button type="button" class="lichess-link" :disabled="busy" @click="emit('refresh')">{{ busy ? 'Checking…' : 'Check now' }}</button>
    </header>
    <p v-if="error" class="lichess-note">{{ error }}</p>
    <p v-else-if="doc && !games.length" class="lichess-note">No correspondence game under way. Start one on lichess.org: it shows here.</p>
    <ul v-if="games.length" class="lichess-list">
      <li v-for="g in games" :key="g.id">
        <button type="button" class="lichess-row" :class="{ open: g.id === openId, mine: g.myTurn }" :aria-expanded="g.id === openId" @click="openGame(g)">
          <span class="lichess-who">vs {{ g.opponent }}<small v-if="g.rating"> ({{ g.rating }})</small></span>
          <span class="lichess-turn">{{ g.myTurn ? 'Your move' : 'Their move' }}<small v-if="g.myTurn && g.secondsLeft !== undefined"> · {{ timeLeft(g.secondsLeft) }}</small></span>
        </button>
        <div v-if="g.id === openId && shown" class="lichess-play">
          <ChessBoard
            :fen="shown.fen"
            :orientation="g.color"
            :mover="g.myTurn && !pending && !sending ? g.color : undefined"
            :last="shown.last"
            :check="inCheck(shown.fen)"
            @move="choose"
          />
          <div v-if="pending" class="lichess-send" role="group" aria-label="Your move">
            <template v-if="promoting">
              <span>Promote to</span>
              <button v-for="p in (['q', 'r', 'b', 'n'] as const)" :key="p" type="button" :aria-pressed="pending.uci.endsWith(p)" @click="promote(p)">{{ { q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' }[p] }}</button>
            </template>
            <button type="button" class="lichess-primary" :disabled="sending" @click="sendPending">{{ sending ? 'Sending…' : `Send ${pending.san}` }}</button>
            <button type="button" :disabled="sending" @click="pending = null">Undo</button>
          </div>
          <p class="lichess-note" aria-live="polite">{{ note || (g.myTurn ? 'Choose your move, then send it.' : 'Waiting for their move.') }}
            · <button type="button" class="lichess-link" @click="emit('open', g.url)">On lichess.org</button></p>
        </div>
      </li>
    </ul>
  </section>
</template>
