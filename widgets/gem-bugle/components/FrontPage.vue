<script setup lang="ts">
import { computed } from 'vue'
import Masthead from './Masthead.vue'
import StoryCard from './StoryCard.vue'
import ArticleCard from './ArticleCard.vue'
import FitList from './FitList.vue'
import type { BugleItem } from '../model'
import type { Story } from '../importance'
import type { PictureOf } from '../images'
import type { Ear } from '../ears'

// 0.5.0 (Guillaume, 2026-12-06): the front page by importance: the most covered story leads, two more beside it,
// then the headlines.
const props = defineProps<{
  stories: Story[]
  dateLabel: string
  edition: number
  sourceCount: number
  refreshing: boolean
  errors: string[]
  picture: PictureOf
  /** 0.20.0: the nameplate's ears (ears.ts) */
  leftEar?: Ear | null
  rightEar?: Ear | null
  /** 0.23.0: a quiet line under the masthead ("Your move in 2 Lichess games"); none: nothing */
  notice?: string | null
}>()

const emit = defineEmits<{
  (event: 'open', item: BugleItem): void
  (event: 'sources', anchor: HTMLElement): void
  (event: 'refresh'): void
  (event: 'ear', side: 'left' | 'right', anchor: HTMLElement): void
  (event: 'notice'): void
}>()

const lead = computed(() => props.stories[0])
const seconds = computed(() => props.stories.slice(1, 3))
const briefs = computed(() => props.stories.slice(3, 12))
// 0.5.2: every source that didn't answer, by name (the reasons in the tooltip)
const failed = computed(() => props.errors.map(error => error.split(': ')[0]))
// 0.5.3: why, when they all failed the same way (a network down says so once)
const reason = computed(() => {
  const reasons = new Set(props.errors.map(error => error.slice(error.indexOf(': ') + 2)))
  return reasons.size === 1 ? ` (${[...reasons][0].replace(/\.$/, '')})` : ''
})
const failedDetail = computed(() => props.errors.join('\n'))

function openSources(event: MouseEvent): void {
  if (event.currentTarget instanceof HTMLElement) emit('sources', event.currentTarget)
}
</script>

<template>
  <div class="front-page">
    <Masthead
      :date-label="dateLabel"
      :edition="edition"
      :source-count="sourceCount"
      :refreshing="refreshing"
      :left-ear="leftEar"
      :right-ear="rightEar"
      @sources="emit('sources', $event)"
      @refresh="emit('refresh')"
      @ear="(side, anchor) => emit('ear', side, anchor)"
    />
    <!-- 0.23.0: the reader's move on Lichess, to the chess page -->
    <button v-if="notice" type="button" class="front-notice" data-gem-skin="link" @click="emit('notice')"><span aria-hidden="true">♞</span> {{ notice }}</button>
    <div v-if="lead" class="front-grid">
      <StoryCard :story="lead" size="lead" :picture="picture(lead.lead.imageUrl, 900)" @open="emit('open', $event.lead)" />
      <div class="front-seconds">
        <StoryCard v-for="story in seconds" :key="story.id" :story="story" size="second" :picture="picture(story.lead.imageUrl, 480)" @open="emit('open', $event.lead)" />
      </div>
      <section v-if="briefs.length" class="brief-column" aria-label="More headlines">
        <h2 data-gem-skin="section-head">More headlines</h2>
        <FitList>
          <ArticleCard v-for="story in briefs" :key="story.id" :item="story.lead" compact @open="emit('open', $event)" />
        </FitList>
      </section>
    </div>
    <section v-else class="empty-edition">
      <span class="empty-ornament">☞</span>
      <h2>{{ refreshing ? 'The presses are running' : 'Nothing printed yet' }}</h2>
      <p v-if="refreshing">The first edition is being gathered from today’s sources.</p>
      <p v-else>The sources didn’t answer. Check them, or try again in a moment.</p>
      <button v-if="!refreshing" type="button" @click="openSources">Open the sources</button>
    </section>
    <p v-if="errors.length && lead" v-gex-tooltip="{ content: 'Sources that didn’t answer', detail: failedDetail }" class="edition-notice" data-gem-skin="notice">
      {{ errors.length === 1 ? errors[0] : `${errors.length} sources didn’t answer${reason}: ${failed.join(', ')}. Their last stories are kept.` }}
    </p>
  </div>
</template>
