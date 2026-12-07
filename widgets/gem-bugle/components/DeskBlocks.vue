<script setup lang="ts">
import StoryCard from './StoryCard.vue'
import ArticleCard from './ArticleCard.vue'
import type { DeskBlock } from '../deskflow'
import type { BugleItem } from '../model'
import type { PictureOf } from '../images'

// 0.14.0: one column of desk blocks (DeskFlowPage): each block a direct child carrying data-flow-key, no margins (the
// flow measures them and the column's gap between them).
defineProps<{
  column: ReadonlyArray<{ block: DeskBlock; continued?: boolean }>
  picture: PictureOf
  measuring?: boolean
}>()

const emit = defineEmits<{
  (event: 'open', item: BugleItem): void
  (event: 'unclip', item: BugleItem): void
}>()
</script>

<template>
  <template v-for="{ block, continued } in column" :key="`${block.key}${continued ? ':cont' : ''}`">
    <h2 v-if="block.kind === 'head'" class="desk-head" data-gem-skin="section-head" :data-flow-key="block.key">
      {{ block.label }}<span v-if="continued" class="desk-cont"> · continued</span>
    </h2>
    <div v-else-if="block.kind === 'lead'" class="flow-block" :data-flow-key="block.key">
      <StoryCard :story="block.story" size="second" :picture="picture(block.story.lead.imageUrl, 560)" @open="emit('open', $event.lead)" />
    </div>
    <div v-else-if="block.kind === 'brief'" class="flow-block" :data-flow-key="block.key">
      <StoryCard :story="block.story" size="brief" @open="emit('open', $event.lead)" />
    </div>
    <div v-else-if="block.kind === 'card'" class="flow-block" :data-flow-key="block.key">
      <ArticleCard :item="block.item" compact @open="emit('open', $event)" />
    </div>
    <div v-else class="flow-block clip-block" :data-flow-key="block.key">
      <ArticleCard :item="block.clip.item" @open="emit('open', $event)" />
      <button type="button" class="clip-remove" data-gem-skin="link" :tabindex="measuring ? -1 : undefined" @click="emit('unclip', block.clip.item)">Unclip</button>
    </div>
  </template>
</template>
