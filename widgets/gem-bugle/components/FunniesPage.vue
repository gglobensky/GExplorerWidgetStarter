<script setup lang="ts">
import { computed, inject } from 'vue'
import { VIEW_PICTURE, type ViewPicture } from '../viewer'
import type { FunniesDay, Comic } from '../funnies'
import type { PictureOf } from '../images'

// 0.16.0 (design batch B): the funny pages. Today's xkcd and a classic from its archive (the same one for every reader
// that day), each with its title text, the line xkcd's site shows on hover. Credited on the page and in the colophon.
const props = defineProps<{
  day?: FunniesDay
  loading: boolean
  picture: PictureOf
}>()

const emit = defineEmits<{
  (event: 'open-url', url: string, title: string): void
  (event: 'retry'): void
}>()

// 0.18.0: a strip clicked opens large (its title text under it)
const view = inject<ViewPicture | null>(VIEW_PICTURE, null)

const strips = computed(() => {
  const list: Array<{ comic: Comic; label: string }> = []
  if (props.day?.latest) list.push({ comic: props.day.latest, label: 'Today’s strip' })
  if (props.day?.classic && props.day.classic.num !== props.day.latest?.num) list.push({ comic: props.day.classic, label: 'From the archive' })
  return list
})

function when(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  if (!y || !m || !d) return ''
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
}
</script>

<template>
  <section class="funnies-page" aria-labelledby="bugle-funnies-title" data-gem-skin="funnies">
    <header class="funnies-header">
      <span class="section-kicker" data-gem-skin="kicker">The funny pages</span>
      <h2 id="bugle-funnies-title">xkcd</h2>
      <p class="funnies-credit">by Randall Munroe · <a href="https://creativecommons.org/licenses/by-nc/2.5/" @click.prevent="emit('open-url', 'https://xkcd.com/license.html', 'xkcd’s licence')">CC BY-NC 2.5</a></p>
    </header>
    <div v-if="strips.length" class="funnies-strips" :class="{ 'funnies-one': strips.length === 1 }">
      <figure v-for="strip in strips" :key="strip.comic.num" class="funnies-strip" data-gem-skin="funnies-strip">
        <figcaption class="funnies-head">
          <span class="funnies-when">{{ strip.label }}</span>
          <b>{{ strip.comic.title }}</b>
          <small>No. {{ strip.comic.num.toLocaleString() }}<template v-if="when(strip.comic.date)"> · {{ when(strip.comic.date) }}</template></small>
        </figcaption>
        <div class="funnies-art">
          <img
            v-if="picture(strip.comic.img, 740).src"
            :src="picture(strip.comic.img, 740).src"
            :alt="strip.comic.title"
            :class="{ 'picture-opens': !!view }"
            v-gex-tooltip="strip.comic.alt"
            @click="view?.($event.currentTarget as HTMLElement, picture(strip.comic.img, 740), strip.comic.title, strip.comic.alt)"
          >
          <span v-else class="funnies-wait">{{ picture(strip.comic.img, 740).state === 'loading' ? 'Loading the strip…' : 'The strip is unavailable.' }}</span>
        </div>
        <p v-if="strip.comic.alt" class="funnies-alt" v-gex-tooltip="strip.comic.alt">{{ strip.comic.alt }}</p>
        <button type="button" class="funnies-link" @click="emit('open-url', strip.comic.link, strip.comic.title)">See it on xkcd.com</button>
      </figure>
    </div>
    <p v-else-if="loading" class="funnies-note">Fetching today’s strip from xkcd…</p>
    <p v-else class="funnies-note">
      {{ day?.error ?? 'The funny pages haven’t been fetched yet.' }}
      <button type="button" @click="emit('retry')">Try again</button>
    </p>
    <p v-if="strips.length && day?.error" class="funnies-note funnies-stale">Yesterday’s strips: {{ day.error }}</p>
  </section>
</template>
