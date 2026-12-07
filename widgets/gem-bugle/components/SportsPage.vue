<script setup lang="ts">
import StoryCard from './StoryCard.vue'
import ArticleCard from './ArticleCard.vue'
import FitList from './FitList.vue'
import type { BugleItem } from '../model'
import type { Story } from '../importance'
import type { PictureOf } from '../images'

// 0.12.0 (Guillaume, 2026-12-06): the sports page. 0.12.2: the stories alone, with room around them, facing the scores.
// 0.13.0: the scores moved to ScoresPage (laid over as many pages as they need).
defineProps<{
  stories: Story[]
  picture: PictureOf
}>()

const emit = defineEmits<{
  (event: 'open', item: BugleItem): void
}>()
</script>

<template>
  <section class="news-desk sports-news" data-gem-skin="news-desk">
    <h2>Sports</h2>
    <template v-if="stories.length">
      <StoryCard :story="stories[0]" size="second" :picture="picture(stories[0].lead.imageUrl, 720)" @open="emit('open', $event.lead)" />
      <FitList class="desk-more sports-more">
        <StoryCard v-for="story in stories.slice(1, 4)" :key="story.id" :story="story" size="brief" @open="emit('open', $event.lead)" />
        <ArticleCard v-for="story in stories.slice(4)" :key="story.id" :item="story.lead" compact @open="emit('open', $event)" />
      </FitList>
    </template>
    <p v-else class="sports-empty">No sports stories in this edition. A sports feed can be added from Sources on the front page.</p>
  </section>
</template>
