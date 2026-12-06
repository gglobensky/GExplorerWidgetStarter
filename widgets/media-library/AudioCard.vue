<!--
  The movie's card in the operations tray (entry.ts `jobs.background`), shown while the sound
  goes on and no Video Club is on screen. The host frames it (title, Open, Stop) and gives it
  this widget's SDK, bound to the same instance: the same lifecycle cells (what plays) and the
  same media element: GEM Shell's parked video (sdk.video().find, useParkedPlayback.ts) or, on
  older shells, the audio element the job holds (acquireElement with the same key).
  With "Keep playing when hidden" (session.picture) the card shows the movie itself: a
  <gex-video-surface> takes the same element, so its picture decodes while the card is on screen
  (and stops again when the tray folds: the shell parks it). ⧉ opens real picture-in-picture.
-->
<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, ref } from 'vue'
import type { WidgetSdk } from 'gexplorer/widgets'
import { BACKGROUND_AUDIO_KEY, SESSION_CELL, type PlaybackSession } from './useBackgroundPlayback'
import { MOVIE_VIDEO_KEY, PARKED_CELL, type ParkedSession } from './useParkedPlayback'

const sdk = inject<WidgetSdk>('widgetSdk')
if (!sdk?.lifecycle || (!sdk.video && !sdk.audio)) throw new Error('[media-library] card: widgetSdk is not available')

const parkedVideo = sdk.video?.().find(MOVIE_VIDEO_KEY) ?? null
const session = parkedVideo
  ? sdk.lifecycle().persistRef<ParkedSession | null>(PARKED_CELL, null)
  : sdk.lifecycle().persistRef<PlaybackSession | null>(SESSION_CELL, null)
/** What sounds: the shell's parked video, or (older shells) the job's audio element. */
const sound: { paused:boolean; currentTime:number; duration:number; play():Promise<void>; pause():void; addEventListener:HTMLMediaElement['addEventListener']; removeEventListener:HTMLMediaElement['removeEventListener'] } =
  parkedVideo?.element ?? sdk.audio!().acquireElement({ key:BACKGROUND_AUDIO_KEY, category:'custom', suspendPolicy:'continue' })

/** The card shows the picture ("Keep playing when hidden"), unless it is in its picture-in-picture window. */
const pip = ref(!!parkedVideo?.pictureInPicture)
const showPicture = computed(() => !!parkedVideo && !!(session.value as ParkedSession | null)?.picture && !pip.value)
/** GEM Shell lets its videos go picture-in-picture (2026-10-25 and later) and the WebView can. */
const canPip = !!parkedVideo && 'pictureInPicture' in parkedVideo && typeof document !== 'undefined' && !!document.pictureInPictureEnabled

const playing = ref(!sound.paused)
const time = ref(sound.currentTime || 0)
const duration = ref(Number.isFinite(sound.duration) ? sound.duration : 0)
const title = computed(() => session.value?.item.seriesTitle ? `${session.value.item.seriesTitle} · ${session.value.item.title}` : session.value?.item.title || 'Movie')
const progress = computed(() => duration.value > 0 ? Math.min(100, (time.value / duration.value) * 100) : 0)

function clock(seconds: number) {
  const s = Math.max(0, Math.floor(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${m}:${String(s % 60).padStart(2, '0')}`
}

function sync() {
  pip.value = !!parkedVideo?.pictureInPicture
  playing.value = !sound.paused
  time.value = sound.currentTime || 0
  duration.value = Number.isFinite(sound.duration) ? sound.duration : 0
}

async function toggle() {
  if (sound.paused) { try { await sound.play() } catch { /* the element says why */ } }
  else sound.pause()
}

async function togglePip() {
  if (!parkedVideo) return
  try {
    if (parkedVideo.pictureInPicture) await document.exitPictureInPicture()
    else await parkedVideo.element.requestPictureInPicture()
  } catch (err) {
    console.warn('[Media Library] picture-in-picture refused', err)
  }
}

function skip(seconds: number) {
  if (Number.isFinite(sound.currentTime)) sound.currentTime = Math.max(0, sound.currentTime + seconds)
}

const EVENTS = ['play', 'pause', 'timeupdate', 'loadedmetadata', 'ended', 'enterpictureinpicture', 'leavepictureinpicture'] as const
onMounted(() => {
  for (const ev of EVENTS) sound.addEventListener(ev, sync)
  sync()
})
onBeforeUnmount(() => {
  for (const ev of EVENTS) sound.removeEventListener(ev, sync)
})
</script>

<template>
  <div class="mlc">
    <div class="mlc-title" v-gex-tooltip="title">{{ title }}</div>
    <div v-if="showPicture" class="mlc-picture" @click="toggle">
      <gex-video-surface :video="parkedVideo" />
    </div>
    <div class="mlc-row">
      <button class="mlc-btn" aria-label="Back 10 seconds" v-gex-tooltip="'Back 10 s'" @click="skip(-10)">↺</button>
      <button class="mlc-btn mlc-main" :aria-label="playing ? 'Pause' : 'Play'" v-gex-tooltip="playing ? 'Pause' : 'Play'" @click="toggle">{{ playing ? '⏸' : '▶' }}</button>
      <button class="mlc-btn" aria-label="Forward 30 seconds" v-gex-tooltip="'Forward 30 s'" @click="skip(30)">↻</button>
      <button v-if="canPip" class="mlc-btn" :class="{ active:pip }" :aria-label="pip ? 'Back from picture-in-picture' : 'Picture-in-picture'" v-gex-tooltip="pip ? 'Back from picture-in-picture' : 'Picture-in-picture'" @click="togglePip">⧉</button>
      <span class="mlc-time">{{ clock(time) }}<template v-if="duration"> / {{ clock(duration) }}</template></span>
    </div>
    <div class="mlc-bar" aria-hidden="true"><div class="mlc-fill" :style="{ width:progress + '%' }"></div></div>
    <small class="mlc-note">{{ pip ? 'In picture-in-picture' : showPicture ? 'Open the Video Club for the full player' : 'Sound only · open the Video Club to see the picture again' }}</small>
  </div>
</template>

<style scoped>
.mlc { display:flex; flex-direction:column; gap:5px; min-width:0; }
.mlc-title { overflow:hidden; font-size:12px; opacity:.9; text-overflow:ellipsis; white-space:nowrap; }
.mlc-row { display:flex; align-items:center; gap:4px; }
.mlc-btn { width:26px; height:22px; padding:0; border:1px solid var(--gex-border, #555); border-radius:4px; color:var(--gex-fg, #eee); background:transparent; cursor:pointer; font-size:11px; line-height:1; }
.mlc-btn:hover, .mlc-btn:focus-visible { border-color:var(--gex-accent, #4ea1ff); background:var(--gex-surface-2, #333); }
.mlc-main { width:32px; }
.mlc-btn.active { border-color:var(--gex-accent, #4ea1ff); color:var(--gex-accent, #4ea1ff); }
.mlc-picture { aspect-ratio:16 / 9; max-height:240px; overflow:hidden; border-radius:4px; background:#000; cursor:pointer; }
.mlc-picture :deep(.gex-video-surface > video) { pointer-events:none; }
.mlc-time { margin-left:auto; font-size:11px; font-variant-numeric:tabular-nums; opacity:.65; }
.mlc-bar { height:3px; overflow:hidden; border-radius:2px; background:var(--gex-op-bar-bg, rgba(255,255,255,.12)); }
.mlc-fill { height:100%; background:var(--gex-accent, #4ea1ff); transition:width 200ms linear; }
.mlc-note { font-size:10px; opacity:.55; }
@media (prefers-reduced-motion: reduce) { .mlc-fill { transition:none; } }
</style>
