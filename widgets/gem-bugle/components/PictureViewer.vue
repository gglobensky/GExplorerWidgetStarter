<script setup lang="ts">
import { computed, ref } from 'vue'
import type { PictureOf } from '../images'

// 0.18.0 (Guillaume: "if we click on an image, it goes fullscreen so we can look at it better"): a picture large, in
// GEM Shell's popover in the middle of the window over a dimmed page (ui().openPopover, placement 'center': Esc or a
// click outside closes it). It shows the copy already on the page at once, then a larger one from the image cache.
// A click toggles fitted / actual size (scrolled when larger than the window).
// 0.25.5 (Guillaume): in the skin's look, not the theme's: the dialog wears the slots viewer and viewer-title
// (Widget.vue), the picture lies on viewer-mat in its own colours (0.25.6, Guillaume: no
// newsprint cast when it's opened large); the caption in the frame's type.
const props = defineProps<{
  url: string
  /** the copy already on the page (shown until the larger one is in) */
  src?: string
  alt?: string
  caption?: string
  picture: PictureOf
  close?: () => void
}>()

const LARGE = 1800
const large = computed(() => props.picture(props.url, LARGE))
const shown = computed(() => large.value.src ?? props.src)
const actual = ref(false)
</script>

<template>
  <figure class="picture-viewer" :class="{ 'viewer-actual': actual }">
    <div class="viewer-frame" data-gem-skin="viewer-mat">
      <img
        v-if="shown"
        :src="shown"
        :alt="alt ?? ''"
        v-gex-tooltip="actual ? 'Fit to the window' : 'Actual size'"
        @click="actual = !actual"
      >
      <span v-else class="viewer-note">{{ large.state === 'failed' ? 'The picture is unavailable.' : 'Loading the picture…' }}</span>
    </div>
    <figcaption v-if="caption || large.state === 'loading'" class="viewer-caption">
      <span v-if="caption">{{ caption }}</span>
      <small v-if="large.state === 'loading' && shown">Loading a larger copy…</small>
    </figcaption>
  </figure>
</template>

<style scoped>
.picture-viewer { margin: 0; display: flex; flex-direction: column; gap: 6px; min-width: 0; max-width: 92vw; }
.viewer-frame { display: grid; place-items: center; max-width: 92vw; max-height: calc(88vh - 70px); overflow: hidden; }
.viewer-actual .viewer-frame { overflow: auto; }
.viewer-frame img { display: block; max-width: 100%; max-height: calc(88vh - 70px); object-fit: contain; cursor: zoom-in; }
.viewer-actual .viewer-frame img { max-width: none; max-height: none; cursor: zoom-out; }
.viewer-note { padding: 40px 60px; font-style: italic; font-size: 13px; line-height: 1.3; opacity: .7; }
.viewer-caption { display: flex; flex-direction: column; gap: 2px; font-style: italic; font-size: 13px; line-height: 1.35; }
.viewer-caption small { font-size: 11px; opacity: .7; }
</style>
