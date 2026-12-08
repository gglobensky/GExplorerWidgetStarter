<script setup lang="ts">
import { computed, ref } from 'vue'
import { useMomentWhen } from '../motion'
import { dailyLadder, isLadderWord, oneApart, type LadderDay } from '../ladder'

// 0.9.0 (design batch B): the word ladder: from the top word to the bottom one, one letter changed a step. The day's
// steps are kept (the parent's lifecycle cell). "Show a way" reveals the shortest one (common words only).
const props = defineProps<{ dateKey: string; day: LadderDay }>()
const emit = defineEmits<{ (event: 'update:day', value: LadderDay): void }>()

const ladder = computed(() => dailyLadder(props.dateKey))
const today = computed<LadderDay>(() => (props.day.date === props.dateKey ? props.day : { date: props.dateKey, steps: [], revealed: false }))
const steps = computed(() => today.value.steps)
const last = computed(() => steps.value[steps.value.length - 1] ?? ladder.value.start)
const done = computed(() => last.value === ladder.value.end)
// 0.27.0: the card glows a moment when the ladder is just climbed (the skin's ladder:solved)
// 0.28.0: the moment GEM Shell holds (the skin's ladder:solved)
const cardEl = ref<HTMLElement | null>(null)
useMomentWhen(() => done.value, 'solved', cardEl)
const typed = ref('')
const notice = ref('')

const status = computed(() => {
  if (done.value) {
    const n = steps.value.length
    return n <= ladder.value.par ? `Climbed in ${n}: par! Well done.` : `Climbed in ${n} (par ${ladder.value.par}).`
  }
  return notice.value || `Change one letter of ${last.value.toUpperCase()}. Par ${ladder.value.par}.`
})

function save(patch: Partial<LadderDay>): void {
  emit('update:day', { ...today.value, ...patch, date: props.dateKey })
}

function add(): void {
  const word = typed.value.trim().toLowerCase()
  if (done.value || !word) return
  if (!/^[a-z]{4}$/.test(word)) { notice.value = 'Four letters, please.'; return }
  if (!oneApart(last.value, word)) { notice.value = `Change exactly one letter of ${last.value.toUpperCase()}.`; return }
  if (!isLadderWord(word)) { notice.value = 'Not in the Bugle’s dictionary.'; return }
  if (word !== ladder.value.end && (word === ladder.value.start || steps.value.includes(word))) { notice.value = 'Already on the ladder.'; return }
  notice.value = ''
  typed.value = ''
  save({ steps: [...steps.value, word] })
}

function undo(): void {
  notice.value = ''
  save({ steps: steps.value.slice(0, -1) })
}
</script>

<template>
  <section class="ladder-card" aria-labelledby="bugle-ladder-title" data-gem-skin="ladder" ref="cardEl">
    <header>
      <span class="section-kicker" data-gem-skin="kicker">One letter at a time</span>
      <h2 id="bugle-ladder-title">Word ladder</h2>
    </header>
    <ol class="ladder-rungs" aria-label="The ladder">
      <li class="ladder-rung rung-end" data-gem-skin="ladder-rung" data-gem-state="given top">{{ ladder.start.toUpperCase() }}</li>
      <li v-for="(word, i) in steps" :key="`${i}:${word}`" class="ladder-rung" :class="{ 'rung-end': word === ladder.end }" data-gem-skin="ladder-rung" :data-gem-state="word === ladder.end ? 'given' : undefined">{{ word.toUpperCase() }}</li>
      <li v-if="!done" class="ladder-rung rung-input" data-gem-skin="ladder-rung">
        <input
          v-model="typed"
          data-gem-skin="ladder-word"
          type="text"
          maxlength="4"
          autocomplete="off"
          spellcheck="false"
          :aria-label="`The next word after ${last}`"
          :placeholder="'· · · ·'"
          @keydown.enter.prevent="add"
        >
      </li>
      <li v-if="!done" class="ladder-rung rung-end rung-target" data-gem-skin="ladder-rung" data-gem-state="target">{{ ladder.end.toUpperCase() }}</li>
    </ol>
    <p class="typeset-status" aria-live="polite">{{ status }}</p>
    <div class="chess-actions">
      <button v-if="!done" type="button" :disabled="!typed.trim()" @click="add">Add</button>
      <button type="button" :disabled="!steps.length" @click="undo">Undo</button>
      <button v-if="!today.revealed" type="button" @click="save({ revealed: true })">Show a way</button>
    </div>
    <p v-if="today.revealed" class="ladder-way">A way: {{ ladder.way.map(w => w.toUpperCase()).join(' → ') }}</p>
  </section>
</template>
