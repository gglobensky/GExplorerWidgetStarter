<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { triviaScore, type TriviaDay } from '../trivia'

// 0.17.0 (design batch B): the day's ten questions from the Open Trivia Database, one at a time (the page never
// scrolls). An answer stays once given: right in green with a ✓, a wrong pick struck through with the right one shown.
// The dots go to any question; the score shows as they're answered. Credited here and in the colophon (CC BY-SA 4.0).
const props = defineProps<{
  day?: TriviaDay
  loading: boolean
}>()

const emit = defineEmits<{
  (event: 'answer', index: number, choice: number): void
  (event: 'retry'): void
  (event: 'open-url', url: string, title: string): void
}>()

const questions = computed(() => props.day?.questions ?? [])
/** The first question not answered yet (the last one when all are) */
const firstOpen = () => {
  const i = props.day?.picked.findIndex(p => p == null) ?? -1
  return i >= 0 ? i : Math.max(0, questions.value.length - 1)
}
const at = ref(firstOpen())
watch(() => props.day?.date, () => { at.value = firstOpen() })
const current = computed(() => questions.value[at.value])
const picked = computed(() => props.day?.picked[at.value] ?? null)
const score = computed(() => triviaScore(props.day))

function choose(choice: number): void {
  if (picked.value != null) return
  emit('answer', at.value, choice)
}
function go(step: number): void {
  at.value = Math.max(0, Math.min(questions.value.length - 1, at.value + step))
}
function answerState(i: number): string | undefined {
  if (picked.value == null || !current.value) return undefined
  if (i === current.value.correct) return 'right'
  if (i === picked.value) return 'wrong'
  return undefined
}
function dotState(i: number): string {
  const p = props.day?.picked[i]
  if (p == null) return 'open'
  return p === questions.value[i]?.correct ? 'right' : 'wrong'
}
</script>

<template>
  <section class="trivia-card" aria-labelledby="bugle-trivia-title" data-gem-skin="trivia">
    <header>
      <span class="section-kicker" data-gem-skin="kicker">Ten questions</span>
      <h2 id="bugle-trivia-title">Trivia</h2>
      <p v-if="score.total" class="trivia-score" aria-live="polite">{{ score.right }} of {{ score.answered }} right<template v-if="score.answered < score.total"> · {{ score.total - score.answered }} to go</template></p>
    </header>
    <template v-if="current">
      <ol class="trivia-dots" aria-label="The questions">
        <li v-for="(q, i) in questions" :key="i">
          <button type="button" class="trivia-dot" :class="[`dot-${dotState(i)}`, { 'dot-here': i === at }]" :aria-current="i === at ? 'step' : undefined" :aria-label="`Question ${i + 1}`" data-gem-skin="trivia-dot" :data-gem-state="dotState(i) === 'right' ? 'correct' : dotState(i) === 'wrong' ? 'wrong' : undefined" @click="at = i">{{ i + 1 }}</button>
        </li>
      </ol>
      <p class="trivia-meta">{{ current.category }} · {{ current.difficulty }}</p>
      <p class="trivia-question">{{ current.question }}</p>
      <div class="trivia-answers" role="group" :aria-label="`Answers to question ${at + 1}`">
        <button
          v-for="(answer, i) in current.answers"
          :key="i"
          type="button"
          class="trivia-answer"
          :class="answerState(i) ? `answer-${answerState(i)}` : ''"
          :disabled="picked != null"
          data-gem-skin="trivia-answer"
          :data-gem-state="answerState(i) === 'right' ? 'correct' : answerState(i)"
          @click="choose(i)"
        ><span class="trivia-mark" aria-hidden="true">{{ answerState(i) === 'right' ? '✓' : answerState(i) === 'wrong' ? '✗' : '' }}</span>{{ answer }}</button>
      </div>
      <p class="typeset-status" aria-live="polite">{{ picked == null ? '' : picked === current.correct ? 'Right!' : `Not quite: ${current.answers[current.correct]}.` }}</p>
      <div class="chess-actions">
        <button type="button" :disabled="at === 0" @click="go(-1)">Previous</button>
        <button type="button" :disabled="at >= questions.length - 1" @click="go(1)">Next</button>
      </div>
    </template>
    <p v-else-if="loading" class="funnies-note">Fetching today’s questions…</p>
    <p v-else class="funnies-note">
      {{ day?.error ?? 'Today’s questions haven’t been fetched yet.' }}
      <button type="button" @click="emit('retry')">Try again</button>
    </p>
    <p class="trivia-credit">Questions from the <a href="https://opentdb.com/" @click.prevent="emit('open-url', 'https://opentdb.com/', 'Open Trivia Database')">Open Trivia Database</a>, <a href="https://creativecommons.org/licenses/by-sa/4.0/" @click.prevent="emit('open-url', 'https://creativecommons.org/licenses/by-sa/4.0/', 'CC BY-SA 4.0')">CC BY-SA 4.0</a></p>
  </section>
</template>
