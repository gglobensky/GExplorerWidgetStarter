<script setup lang="ts">
import { computed, ref } from 'vue'
import { useMomentWhen } from '../motion'
import { dailyCryptogram, solved, type CryptogramDay } from '../cryptogram'

// 0.10.0 (design batch B): the cryptogram. Choose a letter of the code (a click, or ← → to move), type the letter you
// think it stands for: every place it appears is filled. Backspace clears it. A hint reveals one letter. The day's
// guesses are kept (the parent's lifecycle cell).
const props = defineProps<{ dateKey: string; day: CryptogramDay }>()
const emit = defineEmits<{ (event: 'update:day', value: CryptogramDay): void }>()

const puzzle = computed(() => dailyCryptogram(props.dateKey))
const today = computed<CryptogramDay>(() => (props.day.date === props.dateKey ? props.day : { date: props.dateKey, guesses: {}, hints: [] }))
const done = computed(() => solved(puzzle.value, today.value.guesses))
// 0.27.0: the card glows a moment when the saying is just decoded (the skin's cryptogram:solved)
// 0.28.0: the moment GEM Shell holds (the skin's cryptogram:solved)
const cardEl = ref<HTMLElement | null>(null)
useMomentWhen(() => done.value, 'solved', cardEl)
/** The code's letters in reading order, once each. */
const order = computed(() => [...new Set(puzzle.value.cipher.replace(/[^A-Z]/g, ''))])
const selected = ref('')

/** The saying cut in words, each a list of cells (a letter of the code, or a mark kept as it is). */
const words = computed(() => puzzle.value.cipher.split(' ').map(word => word.split('').map(ch => ({ ch, letter: /[A-Z]/.test(ch) }))))

function save(patch: Partial<CryptogramDay>): void {
  emit('update:day', { ...today.value, ...patch, date: props.dateKey })
}

function choose(ch: string): void {
  if (done.value || today.value.hints.includes(ch)) return
  selected.value = ch
}

function step(direction: 1 | -1): void {
  const open = order.value.filter(x => !today.value.hints.includes(x))
  if (!open.length) return
  const at = open.indexOf(selected.value)
  selected.value = open[(at + direction + open.length) % open.length]
}

function guess(letter: string): void {
  const ch = selected.value
  if (!ch || done.value) return
  const guesses = { ...today.value.guesses }
  // A letter stands for one code letter only: taken from another one first
  for (const k of Object.keys(guesses)) if (guesses[k] === letter && !today.value.hints.includes(k)) delete guesses[k]
  guesses[ch] = letter
  save({ guesses })
  step(1)
}

function clear(): void {
  const ch = selected.value
  if (!ch || done.value) return
  const guesses = { ...today.value.guesses }
  delete guesses[ch]
  save({ guesses })
}

function hint(): void {
  const wrong = order.value.filter(x => today.value.guesses[x] !== puzzle.value.key[x])
  if (!wrong.length) return
  const ch = wrong.includes(selected.value) ? selected.value : wrong[0]
  const guesses = { ...today.value.guesses }
  for (const k of Object.keys(guesses)) if (guesses[k] === puzzle.value.key[ch]) delete guesses[k]
  guesses[ch] = puzzle.value.key[ch]
  save({ guesses, hints: [...today.value.hints, ch] })
  if (selected.value === ch) step(1)
}

function onKeydown(event: KeyboardEvent): void {
  if (event.ctrlKey || event.altKey || event.metaKey) return
  const k = event.key
  if (/^[a-z]$/i.test(k)) guess(k.toUpperCase())
  else if (k === 'Backspace' || k === 'Delete') clear()
  else if (k === 'ArrowRight') step(1)
  else if (k === 'ArrowLeft') step(-1)
  else return
  event.preventDefault()
  event.stopPropagation()
}

const status = computed(() => done.value
  ? `Solved${today.value.hints.length ? ` with ${today.value.hints.length} ${today.value.hints.length === 1 ? 'hint' : 'hints'}` : ''}: an old saying.`
  : selected.value ? `What does ${selected.value} stand for? Type a letter.` : 'Choose a letter of the code, then type what it stands for.')
</script>

<template>
  <section class="cryptogram-card" tabindex="0" aria-labelledby="bugle-cryptogram-title" data-gem-skin="cryptogram" ref="cardEl" @keydown="onKeydown">
    <header>
      <span class="section-kicker" data-gem-skin="kicker">An old saying, in code</span>
      <h2 id="bugle-cryptogram-title">Cryptogram</h2>
    </header>
    <div class="cryptogram-text">
      <span v-for="(word, w) in words" :key="w" class="cryptogram-word">
        <template v-for="(cell, i) in word" :key="i">
          <button
            v-if="cell.letter"
            type="button"
            class="cryptogram-cell"
            :class="{ selected: selected === cell.ch, hinted: today.hints.includes(cell.ch), solved: done }"
            data-gem-skin="cryptogram-cell"
            :aria-pressed="selected === cell.ch"
            :data-gem-state="done ? 'correct' : today.hints.includes(cell.ch) ? 'given' : undefined"
            :aria-label="`Code letter ${cell.ch}${today.guesses[cell.ch] ? `, guessed ${today.guesses[cell.ch]}` : ''}`"
            @click="choose(cell.ch)"
          >
            <span class="cryptogram-guess">{{ today.guesses[cell.ch] ?? '' }}</span>
            <span class="cryptogram-code">{{ cell.ch }}</span>
          </button>
          <span v-else class="cryptogram-mark">{{ cell.ch }}</span>
        </template>
      </span>
    </div>
    <p class="typeset-status" aria-live="polite">{{ status }}</p>
    <div class="chess-actions">
      <button type="button" :disabled="done" @click="hint">A hint</button>
      <button type="button" :disabled="done || !selected || !today.guesses[selected]" @click="clear">Clear this letter</button>
    </div>
  </section>
</template>
