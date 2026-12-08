<script setup lang="ts">
import { computed, ref } from 'vue'
import { useMomentWhen } from '../motion'
import { LENGTH, TRIES, dailyWord, isWord, letterMarks, puzzleNumber, score, type Mark, type TypesetDay } from '../typeset'

// 0.8.0 (design batch B): Typeset, the daily word. Typed on the keyboard (the card has the focus once clicked) or on
// its own keys. The day's guesses are kept (the parent's lifecycle cell), so a game goes on after a restart.
const props = defineProps<{ dateKey: string; day: TypesetDay }>()
const emit = defineEmits<{ (event: 'update:day', value: TypesetDay): void }>()

const answer = computed(() => dailyWord(props.dateKey))
const played = computed(() => (props.day.date === props.dateKey ? props.day.guesses : []))
const won = computed(() => played.value.includes(answer.value))
// 0.27.0: the card glows a moment when the word is just set (the skin's typeset:solved)
// 0.28.0: the moment GEM Shell holds (the skin's typeset:solved)
const cardEl = ref<HTMLElement | null>(null)
useMomentWhen(() => won.value, 'solved', cardEl)
const over = computed(() => won.value || played.value.length >= TRIES)
const typing = ref('')
const notice = ref('')
const shake = ref(false)
const keysOf = computed(() => letterMarks(played.value, answer.value))
const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']

const rows = computed(() => Array.from({ length: TRIES }, (_, r) => {
  const word = played.value[r]
  if (word) return { letters: word.split(''), marks: score(word, answer.value) as Array<Mark | undefined>, current: false }
  const current = r === played.value.length && !over.value
  const letters = (current ? typing.value : '').padEnd(LENGTH, ' ').split('')
  return { letters, marks: Array<Mark | undefined>(LENGTH).fill(undefined), current }
}))

const status = computed(() => {
  if (won.value) return played.value.length === 1 ? 'Set in one. Remarkable.' : `Set in ${played.value.length}. Well done.`
  if (over.value) return `The word was ${answer.value.toUpperCase()}. A new one tomorrow.`
  return notice.value || `${TRIES - played.value.length} ${TRIES - played.value.length === 1 ? 'try' : 'tries'} left.`
})

function key(k: string): void {
  if (over.value) return
  notice.value = ''
  if (k === 'enter') return submit()
  if (k === 'back') { typing.value = typing.value.slice(0, -1); return }
  if (/^[a-z]$/.test(k) && typing.value.length < LENGTH) typing.value += k
}

function submit(): void {
  const word = typing.value
  if (word.length < LENGTH) return refuse('Five letters, please.')
  if (!isWord(word)) return refuse('Not in the Bugle’s dictionary.')
  emit('update:day', { date: props.dateKey, guesses: [...played.value, word] })
  typing.value = ''
}

function refuse(message: string): void {
  notice.value = message
  shake.value = false
  requestAnimationFrame(() => { shake.value = true })
}

function onKeydown(event: KeyboardEvent): void {
  if (event.ctrlKey || event.altKey || event.metaKey) return
  const k = event.key === 'Backspace' ? 'back' : event.key === 'Enter' ? 'enter' : event.key.toLowerCase()
  if (k === 'back' || k === 'enter' || /^[a-z]$/.test(k)) { event.preventDefault(); event.stopPropagation(); key(k) }
}
</script>

<template>
  <section class="typeset-card" tabindex="0" aria-labelledby="bugle-typeset-title" data-gem-skin="typeset" ref="cardEl" @keydown="onKeydown">
    <header>
      <span class="section-kicker" data-gem-skin="kicker">The daily word · No. {{ puzzleNumber(dateKey) }}</span>
      <h2 id="bugle-typeset-title">Typeset</h2>
    </header>
    <div class="typeset-grid" role="grid" aria-label="Your guesses">
      <div v-for="(row, r) in rows" :key="r" class="typeset-row" :class="{ current: row.current, shake: row.current && shake }" role="row" @animationend="shake = false">
        <span
          v-for="(letter, i) in row.letters"
          :key="i"
          class="typeset-tile"
          :class="row.marks[i] ? `tile-${row.marks[i]}` : letter.trim() ? 'tile-typed' : ''"
          role="gridcell"
          data-gem-skin="typeset-tile"
          :data-gem-state="row.marks[i] === 'absent' ? 'wrong' : row.marks[i] ?? (letter.trim() ? 'typed' : undefined)"
          :aria-label="letter.trim() ? `${letter.toUpperCase()}${row.marks[i] ? `, ${row.marks[i]}` : ''}` : 'empty'"
        >{{ letter.trim().toUpperCase() }}</span>
      </div>
    </div>
    <p class="typeset-status" aria-live="polite">{{ status }}</p>
    <!-- 0.9.0 (Guillaume: the colours were unexpected): what each mark means -->
    <ul class="typeset-legend" aria-label="What the colours mean">
      <li><span class="typeset-tile tile-correct" data-gem-skin="typeset-tile" data-gem-state="correct">A</span> Right letter, right place</li>
      <li><span class="typeset-tile tile-present" data-gem-skin="typeset-tile" data-gem-state="present">B</span> In the word, elsewhere</li>
      <li><span class="typeset-tile tile-absent" data-gem-skin="typeset-tile" data-gem-state="wrong">C</span> Not in the word</li>
    </ul>
    <div class="typeset-keys" aria-label="Letters">
      <div v-for="(line, l) in ROWS" :key="l" class="typeset-keyrow">
        <button v-if="l === 2" type="button" class="typeset-key wide" data-gem-skin="typeset-key" :disabled="over" @click="key('enter')">Set</button>
        <button
          v-for="ch in line.split('')"
          :key="ch"
          type="button"
          class="typeset-key"
          :class="keysOf[ch] ? `tile-${keysOf[ch]}` : ''"
          data-gem-skin="typeset-key"
          :data-gem-state="keysOf[ch] === 'absent' ? 'wrong' : keysOf[ch]"
          :disabled="over"
          @click="key(ch)"
        >{{ ch.toUpperCase() }}</button>
        <button v-if="l === 2" type="button" class="typeset-key wide" data-gem-skin="typeset-key" :disabled="over" aria-label="Erase" @click="key('back')">⌫</button>
      </div>
    </div>
  </section>
</template>
