<script setup lang="ts">
import { computed, inject } from 'vue'
import StoryPicture from './StoryPicture.vue'
import { sectionLabel } from '../model'
import type { Story } from '../importance'
import type { Picture } from '../images'
import { storyKey, type BugleMarks } from '../reader'
import { states } from '../motion'

// 0.5.0: a story: its picture, its desk and how widely it's covered, its headline and excerpt. 0.5.2: 'brief' (an
// excerpt, no picture); the picture's place shows while it comes.
const props = defineProps<{
  story: Story
  size: 'lead' | 'second' | 'brief'
  picture?: Picture
}>()

const emit = defineEmits<{ (event: 'open', story: Story): void }>()
// 0.6.0: read (opened before) or fresh (new since the Bugle last opened)
const marks = inject<BugleMarks | undefined>('bugleMarks', undefined)
const mark = computed(() => {
  const key = storyKey(props.story.lead)
  return marks?.read.value.has(key) ? 'read' : marks?.fresh.value.has(key) ? 'fresh' : undefined
})

// 0.27.0: fresh ink, a story the edition just brought
const inked = computed(() => !!marks?.inking?.value.has(storyKey(props.story.lead)))

const when = computed(() => props.story.lead.publishedAt
  ? new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(props.story.lead.publishedAt)
  : '')
const coverage = computed(() => {
  const others = props.story.outlets.length - 1
  if (others <= 0) return ''
  const named = props.story.outlets.slice(1, 3).join(', ')
  return others <= 2 ? `Also in ${named}` : `Also in ${named} and ${others - 2} more`
})
</script>

<template>
  <button
    class="story-card"
    :class="[`story-${size}`, mark ? `is-${mark}` : '']"
    type="button"
    data-gem-skin="story"
    :data-gem-state="states(mark === 'read' && 'read', inked && 'inked')"
    :data-gem-key="story.id"
    :aria-label="`Open ${story.lead.title} from ${story.outlets[0]}`"
    @click="emit('open', story)"
  >
    <StoryPicture v-if="picture" :picture="picture" />
    <span class="article-source">
      <span v-if="mark === 'fresh'" class="fresh-mark">New · </span><span v-if="story.section !== 'latest'" class="story-kicker">{{ sectionLabel(story.section) }} · </span>{{ story.outlets[0] }}<span v-if="when"> · {{ when }}</span>
    </span>
    <strong>{{ story.lead.title }}</strong>
    <span v-if="story.lead.summary" class="article-summary">{{ story.lead.summary }}</span>
    <span v-if="coverage" class="story-coverage">{{ coverage }}</span>
  </button>
</template>
