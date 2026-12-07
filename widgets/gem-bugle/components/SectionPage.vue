<script setup lang="ts">
import StoryCard from './StoryCard.vue'
import ArticleCard from './ArticleCard.vue'
import FitList from './FitList.vue'
import { sectionLabel, type BugleItem } from '../model'
import type { SectionGroup } from '../sections'
import type { PictureOf } from '../images'

// 0.5.2 (Guillaume, 2026-12-06): a page of the sections: two desks, each with its lead (picture and excerpt), two
// stories with an excerpt, then headlines, as many as fit. 0.13.3 (Guillaume): a page with one desk centres it (one
// column's worth of stories, not a column and an empty one).
defineProps<{ groups: SectionGroup[]; picture: PictureOf }>()
const emit = defineEmits<{ (event: 'open', item: BugleItem): void }>()
</script>

<template>
  <div class="section-page" :class="{ 'section-alone': groups.length === 1 }">
    <section v-for="group in groups" :key="group.section" class="news-desk" data-gem-skin="news-desk">
      <h2 data-gem-skin="section-head">{{ group.section === 'brightside' ? 'More good news' : sectionLabel(group.section) }}</h2>
      <StoryCard :story="group.stories[0]" size="second" :picture="picture(group.stories[0].lead.imageUrl, 560)" @open="emit('open', $event.lead)" />
      <FitList class="desk-more">
        <StoryCard v-for="story in group.stories.slice(1, 3)" :key="story.id" :story="story" size="brief" @open="emit('open', $event.lead)" />
        <ArticleCard v-for="story in group.stories.slice(3)" :key="story.id" :item="story.lead" compact @open="emit('open', $event)" />
      </FitList>
    </section>
  </div>
</template>
