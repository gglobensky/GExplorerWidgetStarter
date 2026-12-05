<script setup lang="ts">
// GEM YT 0.18.0: the toolbar's panel (sdk.ui().openPopover from the strip's ▣ or ☰). A head (what's playing, the view
// switch, the list's tabs) and a body: GEM YT moves its page over the body (surface.moveTo) and places YouTube's own
// player or list there (page regions). Not watching a video: the whole page, to pick one.
import { computed, onBeforeUnmount, ref } from 'vue'
import { observeSize } from 'gexplorer/widgets'
import ListTabs from './ListTabs.vue'
import type { ListTab } from './listTabs'

const props = defineProps<{
  view: 'video' | 'list'
  tab: ListTab
  watching: boolean
  title: string
  queue?: string | null
  onBody: (el: HTMLElement | null, width: number, height: number) => void
  onView: (v: 'video' | 'list') => void
  onTab: (t: ListTab) => void
  close?: () => void
}>()

const HEAD = 30
/** 0.18.1: GEM Shell's popovers are 640 px at most, their 1 px border included: a pixel more scrolled sideways */
const MAX = 636
const size = computed(() => {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800
  if (props.view === 'list' && props.watching) return { w: Math.min(440, vw - 40), h: Math.min(560, MAX, vh - 120) }
  const w = Math.min(MAX, vw - 40)
  const h = props.watching ? Math.round(w * 9 / 16) + HEAD : Math.min(560, vh - 120)
  return { w, h: Math.min(h, MAX, vh - 120) }
})

const body = ref<HTMLElement | null>(null)
// 2026-12-03: GEM Shell's observeSize (with the widget's box)
observeSize(body, (_s, el) => { const e = el as HTMLElement; props.onBody(e, e.clientWidth, e.clientHeight) })
onBeforeUnmount(() => { props.onBody(null, 0, 0) })
</script>

<template>
  <div class="tb-panel" data-gem-skin="toolbar-panel" :style="{ width: `${size.w}px`, height: `${size.h}px` }">
    <div class="head" :style="{ height: `${HEAD}px` }">
      <template v-if="view === 'list' && watching">
        <ListTabs :tab="tab" :queue="queue" @select="onTab" />
      </template>
      <gex-marquee v-else class="now" :text="title" :tip="true" />
      <span class="spacer"></span>
      <button v-if="watching" class="btn" data-gem-skin="panel-button" v-gex-tooltip="view === 'video' ? 'Up next and your queue, here' : 'The video, here'"
              @click="onView(view === 'video' ? 'list' : 'video')">{{ view === 'video' ? '☰' : '▣' }}</button>
      <button class="btn" data-gem-skin="panel-button" v-gex-tooltip="'Close (the sound keeps playing)'" @click="close?.()">✕</button>
    </div>
    <div ref="body" class="body"></div>
  </div>
</template>

<style scoped>
/* 0.28.0: the look is the skin's (toolbar-panel, panel-button, the list's tile-tab); here the layout, and the black
   behind the video on the skin's shade */
.tb-panel { display: flex; flex-direction: column; overflow: hidden; }
.head { flex: 0 0 auto; display: flex; align-items: center; gap: 4px; padding: 0 4px 0 8px; min-width: 0; }
.now { flex: 1 1 auto; min-width: 0; overflow: hidden; font-size: 12px; font-weight: 600; }
.spacer { flex: 1 1 auto; }
.btn { flex: 0 0 auto; width: 26px; height: 24px; margin: 0; padding: 0; border: 0; color: inherit; background: none; font-size: 13px; cursor: pointer; appearance: none; }
.body { position: relative; flex: 1 1 auto; min-height: 0; background: var(--my-shade); }
</style>
