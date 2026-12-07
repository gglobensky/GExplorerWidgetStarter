<script setup lang="ts">
import { computed } from 'vue'
import StoryPicture from './StoryPicture.vue'
import FitList from './FitList.vue'
import type { BugleItem, WikiDay } from '../model'
import type { BrightPick } from '../brightside'
import type { PictureOf } from '../images'

// 0.5.0 (Guillaume, 2026-12-06): the page after the front: the day's good news first (The Bright Side), then
// Wikipedia's day (today's featured article, the picture of the day, on this day, most read).
// 0.13.2 (Guillaume): no scrollbar: two columns that hold what fits (the Bright Side and On this day; the article, the
// picture and most read), the lists showing their lines that fit whole (FitList); the Bright Side as tall as its story.
const props = defineProps<{
  bright?: BrightPick
  wiki?: WikiDay
  picture: PictureOf
}>()

const emit = defineEmits<{
  (event: 'open', item: BugleItem): void
  (event: 'openUrl', url: string, title: string): void
}>()

const views = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 })
const mostRead = computed(() => props.wiki?.mostRead.slice(0, 6) ?? [])
</script>

<template>
  <div class="inside-page">
    <div class="inside-col">
      <section class="bright-side" data-gem-skin="bright-side" aria-labelledby="bright-side-title">
        <span class="section-kicker" data-gem-skin="kicker">Good news, every day</span>
        <h2 id="bright-side-title">The Bright Side</h2>
        <button v-if="bright" class="bright-story" type="button" :aria-label="`Open ${bright.item.title}`" @click="emit('open', bright.item)">
          <StoryPicture :picture="picture(bright.item.imageUrl, 640)" />
          <span class="article-source">{{ bright.item.outlet ?? bright.item.sourceTitle }}</span>
          <strong>{{ bright.item.title }}</strong>
          <span v-if="bright.item.summary" class="article-summary">{{ bright.item.summary }}</span>
        </button>
        <p v-else class="bright-empty">The good-news desks are quiet today. Tomorrow’s paper will have one.</p>
      </section>

      <section v-if="wiki?.onThisDay.length" class="wiki-box wiki-onthisday wiki-fill" data-gem-skin="wiki-box">
        <span class="section-kicker" data-gem-skin="kicker">On this day</span>
        <FitList tag="ul">
          <li v-for="event in wiki.onThisDay" :key="`${event.year}:${event.text}`">
            <button type="button" class="wiki-line" :disabled="!event.url" @click="event.url && emit('openUrl', event.url, event.text)">
              <span><b>{{ event.year }}</b> {{ event.text }}</span>
            </button>
          </li>
        </FitList>
      </section>
    </div>

    <div class="inside-col">
      <section v-if="wiki?.featured" class="wiki-box wiki-featured" data-gem-skin="wiki-box">
        <span class="section-kicker" data-gem-skin="kicker">From Wikipedia · today’s featured article</span>
        <button type="button" class="wiki-link" @click="emit('openUrl', wiki.featured.url, wiki.featured.title)">
          <StoryPicture class="wiki-thumb" :picture="picture(wiki.featured.imageUrl, 320)" />
          <strong>{{ wiki.featured.title }}</strong>
          <span v-if="wiki.featured.extract" class="article-summary">{{ wiki.featured.extract }}</span>
        </button>
      </section>

      <section v-if="wiki?.picture" class="wiki-box wiki-picture" data-gem-skin="wiki-box">
        <span class="section-kicker" data-gem-skin="kicker">Picture of the day</span>
        <button type="button" class="wiki-link" @click="emit('openUrl', wiki.picture.url, wiki.picture.title)">
          <StoryPicture :picture="picture(wiki.picture.imageUrl, 900)" :alt="wiki.picture.description ?? wiki.picture.title" />
          <span v-if="wiki.picture.description" class="article-summary">{{ wiki.picture.description }}</span>
          <span class="article-byline">{{ [wiki.picture.credit, wiki.picture.license].filter(Boolean).join(' · ') }}</span>
        </button>
      </section>

      <section v-if="mostRead.length" class="wiki-box wiki-mostread wiki-fill" data-gem-skin="wiki-box">
        <span class="section-kicker" data-gem-skin="kicker">Most read on Wikipedia yesterday</span>
        <FitList tag="ol">
          <li v-for="article in mostRead" :key="article.url">
            <button type="button" class="wiki-line" @click="emit('openUrl', article.url, article.title)">
              <span>{{ article.title }}<small v-if="article.views"> · {{ views.format(article.views) }}</small></span>
            </button>
          </li>
        </FitList>
      </section>
    </div>
  </div>
</template>
