<!--
    The player's card in the operations tray (entry.ts `jobs.playback`), shown while
    the playback job runs and no GEM Deck is on screen. The host frames it (title,
    Open, Stop) and gives it this widget's SDK, bound to the same instance: the same
    lifecycle cells (the queue) and the same audio element (acquireElement with the
    same key returns the one the job holds). It follows the track by itself (the
    widget isn't there to tell it): the element's events, and the rack's
    'rack:playlistindex' when it moves on in the queue.
-->
<script setup lang="ts">
import { ref, computed, inject, onMounted, onBeforeUnmount } from 'vue'
import type { WidgetSdk } from 'gexplorer/widgets'
import type { Track } from './usePlayerState'

const sdk = inject<WidgetSdk>('widgetSdk')
if (!sdk?.audio || !sdk.lifecycle) throw new Error('[gem-deck] card: widgetSdk is not available')

const life = sdk.lifecycle()
const audio = sdk.audio()
const queue = life.persistRef<Track[]>('queue', [])
const currentIndex = life.cell<number>('currentIndex', -1)
const sel = { category: 'music' as const, key: 'gem-deck' }
const music = audio.acquireElement({ category: 'music', key: 'primary', suspendPolicy: 'continue' })

const playing = ref(!music.paused)
const time = ref(music.currentTime || 0)
const duration = ref(Number.isFinite(music.duration) ? music.duration : 0)

const title = computed(() => queue.value[currentIndex.value]?.name || 'Nothing playing')
const progress = computed(() => duration.value > 0 ? Math.min(100, (time.value / duration.value) * 100) : 0)

function sync() {
  playing.value = !music.paused
  time.value = music.currentTime || 0
  duration.value = Number.isFinite(music.duration) ? music.duration : 0
}

// The rack moved on in the queue: by item id (the rack's list skips tracks without a URL).
function onRackIndex(e: Event) {
  const d = (e as CustomEvent<{ index?: number; item?: { id?: string } | null }>).detail
  const id = d?.item?.id
  const real = id ? queue.value.findIndex(t => t.id === id) : -1
  if (real >= 0) currentIndex.value = real
}

async function toggle() {
  if (music.paused) { try { await music.play() } catch { /* the element says why */ } }
  else music.pause()
}

function move(step: 'next' | 'prev') {
  void audio.playlists[step](sel, music).then((idx: number) => {
    const item = idx >= 0 ? audio.playlists.get(sel)?.items[idx] : null
    const real = item ? queue.value.findIndex(t => t.id === item.id) : -1
    if (real >= 0) currentIndex.value = real
  })
}

const EVENTS = ['play', 'pause', 'timeupdate', 'loadedmetadata', 'ended'] as const

onMounted(() => {
  for (const ev of EVENTS) music.addEventListener(ev, sync)
  music.addEventListener('rack:playlistindex', onRackIndex as EventListener)
  sync()
})

onBeforeUnmount(() => {
  for (const ev of EVENTS) music.removeEventListener(ev, sync)
  music.removeEventListener('rack:playlistindex', onRackIndex as EventListener)
})
</script>

<template>
  <div class="pc">
    <div class="pc-track" v-gex-tooltip="title">{{ title }}</div>
    <div class="pc-row">
      <button class="pc-btn" aria-label="Previous track" v-gex-tooltip="'Previous'" @click="move('prev')">⏮</button>
      <button class="pc-btn pc-btn--main" :aria-label="playing ? 'Pause' : 'Play'" v-gex-tooltip="playing ? 'Pause' : 'Play'" @click="toggle">
        {{ playing ? '⏸' : '▶' }}
      </button>
      <button class="pc-btn" aria-label="Next track" v-gex-tooltip="'Next'" @click="move('next')">⏭</button>
      <span class="pc-state">{{ playing ? 'Playing' : 'Paused' }}</span>
    </div>
    <div class="pc-bar" aria-hidden="true"><div class="pc-fill" :style="{ width: progress + '%' }"></div></div>
  </div>
</template>

<style scoped>
/* 1.4.1 (2026-12-02): the card is drawn in the operations tray, outside GEM Deck's skin: GEM Shell's palette, no
   fallbacks (always set) */
.pc { --lp-px: var(--gex-px, 1px); display: flex; flex-direction: column; gap: 5px; min-width: 0; }
.pc-track { font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; opacity: .9; }
.pc-row { display: flex; align-items: center; gap: 4px; }
.pc-btn {
  width: calc(var(--lp-px) * 26); height: calc(var(--lp-px) * 22); padding: 0;
  border: 1px solid var(--border); border-radius: 4px;
  font-family: inherit;
  background: transparent; color: var(--fg);
  font-size: 11px; line-height: 1; cursor: pointer;
}
.pc-btn:hover, .pc-btn:focus-visible { background: var(--surface-2); border-color: var(--accent); }
.pc-btn--main { width: calc(var(--lp-px) * 32); }
.pc-state { margin-left: auto; font-size: 11px; opacity: .6; }
.pc-bar { height: 3px; border-radius: 2px; background: color-mix(in oklab, var(--fg) 12%, transparent); overflow: hidden; }
.pc-fill { height: 100%; background: var(--accent); transition: width 200ms linear; }
@media (prefers-reduced-motion: reduce) { .pc-fill { transition: none; } }
</style>
