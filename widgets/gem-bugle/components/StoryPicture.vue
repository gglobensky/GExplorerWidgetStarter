<script setup lang="ts">
import { inject } from 'vue'
import type { Picture } from '../images'
import { VIEW_PICTURE, type ViewPicture } from '../viewer'

// 0.5.2: a story's picture, or its place while it comes ("Loading picture…") or when it couldn't be had.
// 0.18.0 (Guillaume): a click on it opens it large (PictureViewer), not the story under it.
// 0.25.4: cropped around its focus (the faces in it, else its busiest part: images.ts).
const props = defineProps<{ picture: Picture; alt?: string; caption?: string }>()
const view = inject<ViewPicture | null>(VIEW_PICTURE, null)

function open(event: MouseEvent): void {
  if (!view || !props.picture.src || !props.picture.url) return
  event.stopPropagation()
  event.preventDefault()
  view(event.currentTarget as HTMLElement, props.picture, props.alt, props.caption ?? props.alt)
}
</script>

<template>
  <figure v-if="picture.state !== 'none'" class="story-picture" :class="[`picture-${picture.state}`, { 'picture-opens': !!view && !!picture.src }]" data-gem-skin="story-picture" :data-gem-state="picture.state === 'loading' || picture.state === 'failed' ? picture.state : undefined">
    <img v-if="picture.src" :src="picture.src" :alt="alt ?? ''" :style="picture.position ? { objectPosition: picture.position } : undefined" data-gem-skin="story-photo" @click="open">
    <figcaption v-else>{{ picture.state === 'loading' ? 'Loading picture…' : 'Picture unavailable' }}</figcaption>
  </figure>
</template>
