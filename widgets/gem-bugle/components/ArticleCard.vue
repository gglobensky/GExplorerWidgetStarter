<script setup lang="ts">
import { computed, inject } from 'vue'
import type { BugleItem } from '../model'
import { storyKey, type BugleMarks } from '../reader'
import { states } from '../motion'

const props = defineProps<{
  item: BugleItem
  lead?: boolean
  compact?: boolean
}>()

const emit = defineEmits<{ (event: 'open', item: BugleItem): void }>()
const when = computed(() => props.item.publishedAt
  ? new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(props.item.publishedAt)
  : '')
// 0.6.0: read (opened before) or fresh (new since the Bugle last opened); the outlet a desk gathered it from (GDELT)
const marks = inject<BugleMarks | undefined>('bugleMarks', undefined)
const mark = computed(() => {
  const key = storyKey(props.item)
  return marks?.read.value.has(key) ? 'read' : marks?.fresh.value.has(key) ? 'fresh' : undefined
})
// 0.27.0: fresh ink, a story the edition just brought
const inked = computed(() => !!marks?.inking?.value.has(storyKey(props.item)))
</script>

<template>
  <button
    class="article-card"
    :class="[{ 'article-lead': lead, 'article-compact': compact }, mark ? `is-${mark}` : '']"
    type="button"
    data-gem-skin="headline"
    :data-gem-state="states(mark === 'read' && 'read', inked && 'inked')"
    :data-gem-key="`${item.sourceId}:${item.id}`"
    :aria-label="`Open ${item.title} from ${item.outlet ?? item.sourceTitle}`"
    @click="emit('open', item)"
  >
    <span class="article-source"><span v-if="mark === 'fresh'" class="fresh-mark">New · </span>{{ item.outlet ?? item.sourceTitle }}<span v-if="when"> · {{ when }}</span></span>
    <strong>{{ item.title }}</strong>
    <span v-if="!compact && item.display === 'summary' && item.summary" class="article-summary">{{ item.summary }}</span>
    <span v-if="item.author && lead" class="article-byline">By {{ item.author }}</span>
  </button>
</template>
