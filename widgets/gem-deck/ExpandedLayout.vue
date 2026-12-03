<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { startRename, useGemContext } from 'gexplorer/widgets'
import type { GexScrollAreaRef, TooltipOptions } from 'gexplorer/widgets'
import type { Track } from './usePlayerState'
import { reasonText } from './usePlaylist'
import { useVolumePopover } from './useVolumePopover'
import Timeline from './Timeline.vue'   // 1.3.0: the timeline drawn from the widget's own elements

/**
 * A track's tooltip: its name, then its length (the playing one: the element's); a greyed
 * one says why it can't play and that playing it tries again.
 */
function rowTip(t: Track) {
  // CHANGED (1.1.0): the track's own length first (the element's is the playing one's only once it has loaded it)
  const isCurrent = t.id === props.queue[props.currentIndex]?.id
  const secs = t.duration || (isCurrent ? props.duration : 0)
  const lines: string[] = []
  if (secs) lines.push(fmtTime(secs))
  if (t.missing) lines.push(`Can't be played: ${reasonText(t.missingReason)}`, 'Double-click to try again')
  return lines.length ? { content: t.name, detail: lines.join('\n') } : t.name
}

const props = defineProps<{
  // State
  queue: Track[]
  displayQueue: Track[]
  currentIndex: number
  selectedIndex: number
  current: any
  hasTracks: boolean
  canPrev: boolean
  canNext: boolean
  isPlaying: boolean
  isLoading: boolean
  currentTime: number
  duration: number
  volume: number
  repeat: 'off' | 'one' | 'all'
  shuffle: boolean
  queueName: string
  volumeIcon: string
  playbackRate: number
  playbackRateLabel: string
  sortableState: any
  
  // UI
  layoutClass: string
  showQueue: boolean
  isDropActive: boolean
  
  // Marquee
  marqueeOn: boolean
  marqueeDir: string
  resizePhase?: string
  
  // Refs
  setMarqueeBox: (el: Element | null) => void
  setMarqueeCopy: (el: Element | null) => void
}>()

const emit = defineEmits<{
  (e: 'seek', fraction: number): void   // 1.3.0: 0-1 (Timeline.vue)
  (e: 'adjust-speed', delta: number): void
  (e: 'toggle-shuffle'): void
  (e: 'toggle-repeat'): void
  (e: 'click-pick'): void
  (e: 'toggle-mute'): void
  (e: 'vol-input', value: number): void
  (e: 'toggle-queue'): void
  (e: 'rename-queue', name: string): void
  (e: 'save-playlist'): void
  (e: 'clear-queue'): void
  (e: 'row-dblclick', track: Track): void
  (e: 'row-click', index: number): void
  (e: 'start-row-drag', index: number, event: MouseEvent): void
  (e: 'remove-at', index: number): void
  (e: 'row-menu', track: Track, event: MouseEvent): void
}>()


const controlsEl = ref<HTMLElement | null>(null)
// The list scrolls in the shell's scroll area (2026-10-23): its strips, its minimum (two rows),
// the place keeps the player tall enough for it. queueEl: its scrolling element (drag reorder).
const queueArea = ref<GexScrollAreaRef | null>(null)
const queueEl = computed(() => queueArea.value?.el ?? null)
// 🔊: the slider in the shell's popover (useVolumePopover.ts)
const volPop = useVolumePopover({
  volume: () => props.volume,
  onInput: (v) => emit('vol-input', v),
  onMute: () => emit('toggle-mute'),
})

const isPressing = ref(false)

// NEW (1.6.0, 2026-12-03; GEM Shell's claude/cassette-deck-design.md 1): a cassette, when the skin asks for one (variant
// cassette): its shell, a label (the queue's name; its tracks and length), a window with two packs of tape and two
// reels. Its look and motion are the skin's (the reels turn with the value playing, the packs follow progress); its
// size and places are this layout's (a real cassette's proportions).
const ctx = useGemContext()
// CHANGED (1.6.1, Guillaume): in every width (the sidebar's too), scaled down to fit (the bay's width: its CSS)
const cassetteLine = computed(() => {
  const n = props.queue.length
  const secs = props.queue.reduce((sum, t) => sum + (t.duration || 0), 0)
  const mins = Math.round(secs / 60)
  return `${n} track${n === 1 ? '' : 's'}${mins ? ` · ${mins} min` : ''}`
})

// Narrow classes: two fixed control rows (transport, then the rest) instead of clipping.
const compact = computed(() => ['narrow', 'ultra', 'micro'].includes(props.layoutClass))

const playTooltip = computed((): TooltipOptions => {
  const head = props.isPlaying ? 'Pause' : 'Play'
  const name = props.current?.name
  const timeLine = `${fmtTime(props.currentTime)} / ${fmtTime(props.duration || 0)}`
  return name
    ? { content: head, detail: `${name}\n${timeLine}` }
    : { content: head }
})

const seekTooltip = computed((): TooltipOptions => ({
  content: fmtTime(props.currentTime) + ' / ' + fmtTime(props.duration || 0),
}))

// ✎: the shell's rename box over the queue's head (2026-10-23: was this layout's own overlay):
// the head's width and font, growing with the name; Enter / a click away keeps it, Esc doesn't.
const queueHeadEl = ref<HTMLElement | null>(null)

// CHANGED (1.6.2): over the cassette's label when the skin shows one (it is the queue's head then)
const labelTitleEl = ref<HTMLElement | null>(null)
function onBeginRename() {
  const head = labelTitleEl.value ?? queueHeadEl.value?.querySelector<HTMLElement>('.gex-fold-header') ?? queueHeadEl.value
  if (!head) return
  void startRename(head, {
    value: props.queueName,
    validate: (v) => v.trim() ? null : 'A name is needed.',
    onCommit: (name) => emit('rename-queue', name),
  })
}

// NEW (1.6.2): the cassette's label folds and shows the list as the head did (a double-click; Enter / Space)
function onLabelDblClick(e: MouseEvent) {
  if ((e.target as HTMLElement).closest('button')) return
  emit('toggle-queue')
}

function fmtTime(sec: number) {
  if (!isFinite(sec)) return '0:00'
  const s = Math.floor(sec % 60)
  const m = Math.floor(sec / 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

function onPointerDown(e: PointerEvent) {
  if (e.button !== 0) return
  const t = e.target as HTMLElement
  if (t.closest('.queue-area')) isPressing.value = true
}

function onPointerUp() {
  isPressing.value = false
}

/** 1.3.0: a row's states (the skin draws them): the one playing, one that can't play, the one being moved. */
function rowState(t: Track): string | undefined {
  const s = [
    t.id === props.queue[props.currentIndex]?.id ? 'current' : '',
    t.missing ? 'missing' : '',
    props.sortableState.isDragging && props.sortableState.draggingId === t.id ? 'dragged' : '',
  ].filter(Boolean).join(' ')
  return s || undefined
}

const onRowClick = (index: number, event: MouseEvent) => {
  if ((event.target as HTMLElement).closest('.icon-btn')) return
  const track = props.displayQueue[index]
  const realIndex = props.queue.findIndex(t => t.id === track.id)
  console.log('[ExpandedLayout] Display index:', index, 'Real index:', realIndex)
  emit('row-click', realIndex)
}

onMounted(() => {
  document.addEventListener('pointerup', onPointerUp)
  document.addEventListener('pointercancel', onPointerUp)
  window.addEventListener('blur', onPointerUp)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerup', onPointerUp)
  document.removeEventListener('pointercancel', onPointerUp)
  window.removeEventListener('blur', onPointerUp)
})

defineExpose({ controlsEl, queueEl })
</script>

<template>
  <!-- 1.3.0 (2026-12-02): the widget contract; its look is Widget.vue's <style skin> block (its default skin): this
       file's CSS is structure only. The panel's states: a drop goes here, a row pressed (a drag may start). -->
  <div
    class="player-root"
    data-gem-skin="panel"
    :data-gem-state="[isDropActive ? 'drop-target' : '', isPressing ? 'pressing' : ''].filter(Boolean).join(' ') || undefined"
    :class="[layoutClass, { dragging: sortableState.isDragging }]"
    @pointerdown="onPointerDown"
  >
    <!-- Controls -->
    <div class="controls" :class="layoutClass" ref="controlsEl">
      <!-- Row 1 -->
      <div class="row-1">
        <!-- Adding files: the ➕ under the queue's name (and the empty queue's button), every layout -->

        <!-- Transport controls: entry.ts's commands (v-gex-command): a click runs one as its key does,
             the tooltip shows the keys the user chose -->
        <div class="transport-group">
          <button
            class="btn transport-btn narrow"
            data-gem-skin="button.previous"
            type="button"
            :disabled="!canPrev"
            v-gex-command="'previous-track'"
          >
            ⏮
          </button>
          <button
            class="btn transport-btn primary"
            data-gem-skin="button.play"
            :data-gem-state="[isLoading ? 'loading' : '', isPlaying ? 'on' : ''].filter(Boolean).join(' ') || undefined"
            type="button"
            :disabled="!hasTracks"
            v-gex-command="{ id: 'play-pause', ...playTooltip }"
          >
            {{ isPlaying ? '⏸' : '▶' }}
          </button>
          <button
            class="btn transport-btn narrow"
            data-gem-skin="button.next"
            type="button"
            :disabled="!canNext"
            v-gex-command="'next-track'"
          >
            ⏭
          </button>
        </div>

        <!-- The rest: on row 1 in wide / medium; its own row in the narrow classes (CSS) -->
        <div class="aux-group">
        <!-- Playback Rate -->
        <button
          v-if="layoutClass !== 'micro'"
          class="btn narrow"
          data-gem-skin="button.speed"
          type="button"
          v-gex-tooltip="{ content: 'Playback speed', detail: 'Left-click to increase · Right-click to decrease' }"
          @click="emit('adjust-speed', 0.1)"
          @contextmenu.prevent.stop="emit('adjust-speed', -0.1)"
        >
          {{ playbackRateLabel }}
        </button>

        <!-- Shuffle -->
        <button
          class="btn narrow"
          data-gem-skin="button.shuffle"
          :data-gem-state="shuffle ? 'on' : undefined"
          type="button"
          v-gex-tooltip="{ content: shuffle ? 'Shuffle: On' : 'Shuffle: Off', detail: 'Randomises playback order' }"
          @click="emit('toggle-shuffle')"
        >
          🔀
        </button>

        <!-- Repeat -->
        <button
          class="btn narrow"
          data-gem-skin="button.repeat"
          :data-gem-state="repeat !== 'off' ? 'on' : undefined"
          type="button"
          v-gex-tooltip="{ content: repeat === 'off' ? 'Repeat: Off' : repeat === 'all' ? 'Repeat: All' : 'Repeat: One', detail: 'Click to cycle: Off → All → One' }"
          @click="emit('toggle-repeat')"
        >
          {{ repeat === 'one' ? '🔂' : '🔁' }}
        </button>

        <!-- Volume (with popover) -->
        <button
          class="btn vol-btn narrow"
          data-gem-skin="button.volume"
          :data-gem-state="volPop.open.value ? 'on' : undefined"
          type="button"
          :aria-expanded="volPop.open.value ? 'true' : 'false'"
          v-gex-tooltip="{ content: `Volume: ${Math.round(volume * 100)}%`, detail: 'Click to open volume slider' }"
          @click="volPop.toggle"
        >
          {{ volumeIcon }}
        </button>
        </div>
      </div>

      <!-- Row 2: Seek bar + time -->
      <div class="row-2 timeline">
        <span v-if="layoutClass !== 'micro'" class="mono time-label" data-gem-skin="time">{{ fmtTime(currentTime) }}</span>

        <!-- 1.3.0: the widget's own timeline (Timeline.vue: a skin can reshape it), was a range input -->
        <div class="seek-wrap">
          <Timeline :current-time="currentTime" :duration="duration" :disabled="!hasTracks || !duration"
                    :tooltip="seekTooltip" @seek="f => emit('seek', f)" />
        </div>

        <span v-if="layoutClass === 'wide'" class="mono time-label" data-gem-skin="time">-{{ fmtTime(Math.max(0, (duration || 0) - currentTime)) }}</span>
      </div>
    </div>

    <!-- 1.6.0: the skin's cassette (variant cassette). CHANGED (1.6.2, Guillaume): it is the queue's head then: its
         label the queue's name (✎ renames; a double-click, Enter or Space folds the list), 🗑 on its bottom edge at the
         left, ➕ 💾 at the right; the head and the tools' row under it aren't shown -->
    <template v-if="ctx.variant.cassette === 'shown'">
    <div class="cassette-bay">
      <div class="cassette" data-gem-skin="cassette" role="group" :aria-label="`Queue: ${queueName || 'Mixtape'}`">
        <div class="cassette-label" data-gem-skin="cassette-label" role="button" tabindex="0" :aria-expanded="showQueue ? 'true' : 'false'"
             v-gex-tooltip="{ content: queueName || 'Mixtape', detail: showQueue ? 'Double-click to fold the list' : 'Double-click to show the list' }"
             @dblclick="onLabelDblClick" @keydown.enter.self.prevent="emit('toggle-queue')" @keydown.space.self.prevent="emit('toggle-queue')">
          <span ref="labelTitleEl" class="label-title" data-gem-skin="label-title" data-gem-skin-decor>{{ queueName || 'Mixtape' }}</span>
          <span class="label-line" data-gem-skin="label-line" data-gem-skin-decor>{{ cassetteLine }}</span>
          <button v-if="queue.length" class="icon-btn cassette-btn cassette-rename" data-gem-skin="icon-button.cassette" type="button" v-gex-tooltip="'Rename the playlist'" @click.stop="onBeginRename">✎</button>
        </div>
        <div class="cassette-window" data-gem-skin="cassette-window" aria-hidden="true">
          <span class="tape left" data-gem-skin="tape.left" data-gem-skin-decor></span>
          <span class="tape right" data-gem-skin="tape.right" data-gem-skin-decor></span>
          <span class="reel left" data-gem-skin="reel.left" data-gem-skin-decor></span>
          <span class="reel right" data-gem-skin="reel.right" data-gem-skin-decor></span>
        </div>
        <button v-if="queue.length" class="icon-btn cassette-btn cassette-clear" data-gem-skin="icon-button.cassette" type="button" v-gex-tooltip="'Clear the queue'" @click="emit('clear-queue')">🗑</button>
        <button class="icon-btn cassette-btn cassette-add" data-gem-skin="icon-button.cassette" type="button" v-gex-tooltip="{ content: 'Add to the queue', detail: 'Audio files and playlists' }" @click.stop.prevent="emit('click-pick')">➕</button>
        <button v-if="queue.length" class="icon-btn cassette-btn cassette-save" data-gem-skin="icon-button.cassette" type="button" v-gex-tooltip="{ content: 'Save playlist to file', detail: 'M3U8: opens in other players too' }" @click="emit('save-playlist')">💾</button>
      </div>
    </div>
    </template>

    <!-- Queue head (2026-10-09): the shared fold header — double-click folds / unfolds the
         list, ✎ renames; a long name scrolls instead of pushing anything out. -->
    <div v-if="queue.length && ctx.variant.cassette !== 'shown'" ref="queueHeadEl" class="queue-head" data-gem-skin="queue-head" data-rename-row>
      <gex-fold-header
        :label="queueName"
        :status="String(queue.length)"
        :folded="!showQueue"
        :hint="showQueue ? 'Double-click to fold the list' : 'Double-click to show the list'"
        @update:folded="emit('toggle-queue')"
      >
        <template #actions>
          <button class="icon-btn qh-edit" data-gem-skin="icon-button" type="button" v-gex-tooltip="'Rename the playlist'" @click.stop="onBeginRename">✎</button>
        </template>
      </gex-fold-header>
    </div>

    <!-- Under the head: 🗑 on the left, ➕ 💾 on the right -->
    <div v-if="queue.length && ctx.variant.cassette !== 'shown'" class="queue-tools">
      <div class="qt-side qt-left">
        <button class="icon-btn" data-gem-skin="icon-button" type="button" v-gex-tooltip="'Clear the queue'" @click="emit('clear-queue')">🗑</button>
      </div>
      <div class="qt-side qt-right">
        <button class="icon-btn" data-gem-skin="icon-button" type="button" v-gex-tooltip="{ content: 'Add to the queue', detail: 'Audio files and playlists' }" @click.stop.prevent="emit('click-pick')">➕</button>
        <button class="icon-btn" data-gem-skin="icon-button" type="button" v-gex-tooltip="{ content: 'Save playlist to file', detail: 'M3U8: opens in other players too' }" @click="emit('save-playlist')">💾</button>
      </div>
    </div>

    <!-- Queue List: the column header stays put, the rows scroll (at least two shown) -->
    <gex-scroll-area
    v-if="queue.length && showQueue"
    ref="queueArea"
    class="queue-area"
    :min-rows="2"
    >
    <template #head>
        <div class="row header" data-gem-skin="row.head">
            <span>#</span><span>Title</span><span class="dur">Length</span><span class="act"></span>
        </div>
    </template>

    <!-- 1.3.0: a row's identity (data-gem-key: GEM Shell slides the others when one comes, goes or moves), its
         states (current, missing, dragged; selected is aria-selected) -->
    <div
        v-for="(t, i) in displayQueue"
        :key="t.id"
        :data-track-id="t.id"
        :data-gem-key="t.id"
        class="row item"
        data-gem-skin="row"
        role="option"
        :aria-selected="t.id === queue[selectedIndex]?.id ? 'true' : 'false'"
        :data-gem-state="rowState(t)"
        @dblclick="emit('row-dblclick', t)"
        @click="onRowClick(i, $event)"
        @contextmenu="emit('row-menu', t, $event)"
        @pointerdown="emit('start-row-drag', i, $event)"
    >
        <span class="idx" data-gem-skin="row-number" data-gem-skin-decor>{{ i + 1 }}</span>

        <span class="title" data-gem-skin="row-title" data-gem-skin-decor v-gex-tooltip="rowTip(t)">
        <template v-if="t.id === queue[currentIndex]?.id">
            <span
            :ref="(el) => setMarqueeBox(el as Element | null)"
            class="marquee"
            :class="{ run: marqueeOn, suspend: resizePhase === 'active' }"
            :data-dir="marqueeDir"
            >
            <span class="marquee-track">
                <span :ref="(el) => setMarqueeCopy(el as Element | null)" class="copy">{{ t.name }}</span>
                <span class="copy" aria-hidden="true">{{ t.name }}</span>
            </span>
            </span>
        </template>
        <template v-else>
            {{ t.name }}
        </template>
        <span v-if="t.missing" class="skip-tag">[missing]</span>
        </span>

        <!-- Narrowest lists (no ✕ column): a ✕ over the title's end, on hover / selection -->
        <button
            v-if="['ultra', 'micro'].includes(layoutClass)"
            class="icon-btn row-x"
            data-gem-skin="icon-button.remove"
            type="button"
            v-gex-tooltip="{ content: 'Remove from queue', detail: 'Or select it and press the key shown.', command: 'remove-track' }"
            @click.stop="emit('remove-at', i)"
            @pointerdown.stop
        >
            ✕
        </button>

        <span class="dur" data-gem-skin="row-length" data-gem-skin-decor>
          <!-- CHANGED (1.1.0): its own length (the playing one showed the element's: 0:00 before it loaded, and
               the next track's while the element moved on) -->
          {{
            t.duration
              ? fmtTime(t.duration)
              : (t.id === queue[currentIndex]?.id && duration ? fmtTime(duration) : '—')
          }}
        </span>

        <span class="act">
        <button
            class="icon-btn"
            data-gem-skin="icon-button.remove"
            type="button"
            v-gex-tooltip="'Remove from queue'"
            @click.stop="emit('remove-at', i)"
        >
            ✕
        </button>
        </span>
    </div>
    </gex-scroll-area>
    <!-- Empty State -->
    <div v-if="queue.length === 0" class="empty" data-gem-skin="note">
      <p>Drop audio files here or</p>
      <button class="btn" data-gem-skin="button" type="button" @click.stop.prevent="emit('click-pick')">Add files…</button>
    </div>
  </div>
</template>

<style scoped>
/* 1.3.0 (2026-12-02): structure only (layout, sizes, text sizes, what shows when). The look (fills, borders, hovers,
   the playing row, the drag marks, the timeline) is the default skin's: Widget.vue's <style skin> block.
   (2026-11-14: these variables live on the player's root, never :root; --lp-px is one px at 100 % text.) */

.empty {
  margin: 8px auto 0;
  text-align: center;
}

/* ====================== ROOT ====================== */
.player-root {
  --lp-px: var(--gex-px, 1px);
  --btn-h: calc(var(--lp-px) * 32);
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
  background: var(--my-base);   /* glass-capable: its fill stays here (the theme may turn it to glass) */
  color: var(--my-text);
  border-style: solid;
  border-width: 1px;
  border-color: transparent;
  padding: var(--space-sm, 8px);
  box-sizing: border-box;
}
.player-root.dragging, .player-root.dragging * { user-select: none; }

/* ====================== CONTROLS ====================== */
.controls {
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 0 0 auto;
}
.row-1 {
  display: flex;
  align-items: center;
  gap: 8px;
  height: var(--btn-h);
}
.row-2 {
  display: flex;
  align-items: center;
  gap: 8px;
  height: var(--btn-h);
}

.transport-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.timeline {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.seek-wrap {
  height: var(--btn-h);
  position: relative;
  flex: 1;
  display: flex;
  align-items: stretch;
  min-width: 48px;
}
.time-label { font-variant-numeric: tabular-nums; white-space: nowrap; }

/* Secondary buttons (speed, shuffle, repeat, volume); wide / medium: at the row's right end */
.aux-group { display: flex; align-items: center; gap: 8px; min-width: 0; }
.controls.wide .aux-group,
.controls.medium .aux-group { margin-left: auto; }
.player-root.micro .aux-group .btn { padding: 0 4px; min-width: 0; }

/* Narrow classes: two fixed rows, transport centred, the rest spread below */
.controls.narrow .row-1,
.controls.ultra .row-1,
.controls.micro .row-1 { flex-wrap: wrap; height: auto; row-gap: 6px; }
.controls.narrow .transport-group,
.controls.ultra .transport-group,
.controls.micro .transport-group { flex: 1 0 100%; justify-content: center; }
.controls.narrow .aux-group,
.controls.ultra .aux-group,
.controls.micro .aux-group { flex: 1 0 100%; justify-content: space-between; gap: 4px; }

.controls.wide .row-2,
.controls.medium .row-2 { justify-content: space-between; }
.controls.narrow .row-1 { justify-content: space-between; }
.controls.narrow .row-2 { gap: 8px; }
.controls.ultra .row-1, .controls.micro .row-1 { gap: 4px; }

.player-root.ultra .transport-group,
.player-root.micro .transport-group { gap: 4px; }

/* Buttons: one height; width by layout */
.btn {
  font-family: inherit; font-size: inherit;   /* a <button> doesn't inherit the text size by itself (13.33px) */
  height: var(--btn-h);
  line-height: calc(var(--btn-h) - 2px);
  padding: 0 8px;
  box-sizing: border-box;
  border: 1px solid transparent;
  background: transparent;
  color: inherit;
  cursor: pointer;
}
.btn:disabled { cursor: not-allowed; }
.btn.narrow { padding: 0 6px; }

.player-root.ultra .vol-btn,
.player-root.micro .vol-btn {
  min-width: calc(var(--lp-px) * 26); width: calc(var(--lp-px) * 26); padding: 0; text-align: center;
}

/* ====================== QUEUE HEAD (gex-fold-header: the skin paints the box around it) ====================== */
.queue-head { margin-top: 8px; min-width: 0; }
.queue-head .gex-fold-header {
  height: calc(var(--lp-px) * 28); padding: 0 4px 0 8px; font-size: 13px; font-weight: 600; letter-spacing: 0;
  opacity: 1; border: 0; background: transparent;
}
.icon-btn { width: calc(var(--lp-px) * 22); height: calc(var(--lp-px) * 22);
  font-family: inherit; font-size: inherit; border: 1px solid transparent; box-sizing: border-box;
  display: grid; place-items: center; background: transparent; color: inherit; padding: 0;
  cursor: pointer;
}

/* ====================== QUEUE TOOLS ====================== */
.queue-tools {
  display: flex; justify-content: space-between; align-items: center;
  margin: 4px 0 6px; min-width: 0;
}
.qt-side { display: flex; gap: 6px; min-width: 0; }

/* ====================== QUEUE LIST ====================== */
.queue-area { flex: 0 1 auto; }
.queue-area :deep(.gsa-view) { contain: layout paint; overflow-anchor: none; }

.row {
  display: grid;
  grid-template-columns: calc(var(--lp-px) * 36) 1fr calc(var(--lp-px) * 70) calc(var(--lp-px) * 40);
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
}
.row.header { font-weight: 600; }
.row.item { cursor: grab; position: relative; }
.row.item:active { cursor: grabbing; }
.row.item[data-gem-state~="dragged"] { z-index: 10; }

/* ✕ over the title's end (ultra / micro: no ✕ column) */
.row-x {
  position: absolute; right: 6px; top: 50%; transform: translateY(-50%);
  opacity: 0; pointer-events: none; transition: opacity .12s ease;
}
.row.item:hover .row-x,
.row.item[aria-selected="true"] .row-x { opacity: 1; pointer-events: auto; }

/* ✕ only on hover / selection (what shows when) */
.row.item .act .icon-btn { opacity: 0; pointer-events: none; transition: opacity .12s ease; }
.row.item:hover .act .icon-btn,
.row.item[aria-selected="true"] .act .icon-btn { opacity: 1; pointer-events: auto; }

.title { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; display: block; min-width: 0; }
.dur { text-align: right; }
.act { display: flex; justify-content: flex-end; }

/* Narrowest list: only Title */
.player-root.ultra .queue-area .row,
.player-root.micro .queue-area .row { grid-template-columns: 1fr; }
.player-root.ultra .queue-area .idx,
.player-root.ultra .queue-area .dur,
.player-root.ultra .queue-area .act,
.player-root.micro .queue-area .idx,
.player-root.micro .queue-area .dur,
.player-root.micro .queue-area .act { display: none; }
.player-root.ultra .queue-area .row.header,
.player-root.micro .queue-area .row.header { grid-template-columns: 1fr; }
.player-root.ultra .queue-area .row.header > :first-child,
.player-root.micro .queue-area .row.header > :first-child { display: none; }
.player-root.ultra .queue-area .row.header .dur,
.player-root.ultra .queue-area .row.header .act,
.player-root.micro .queue-area .row.header .dur,
.player-root.micro .queue-area .row.header .act { display: none; }

/* ====================== MARQUEE ====================== */
.marquee {
  position: relative; display: block; overflow: hidden;
  -webkit-mask-image: linear-gradient(90deg, transparent 0, #000 16px, #000 calc(100% - 16px), transparent 100%);
          mask-image: linear-gradient(90deg, transparent 0, #000 16px, #000 calc(100% - 16px), transparent 100%);
}
.marquee .marquee-track { display: flex; will-change: transform; transform: translate3d(0,0,0); gap: var(--gap, 28px); }
.marquee .copy[aria-hidden="true"] { visibility: hidden; }
.marquee.run .copy[aria-hidden="true"] { visibility: visible; }
.marquee .copy { flex: 0 0 auto; min-width: max-content; }
.marquee.run[data-dir="left"]  .marquee-track { animation: slide-left  var(--marquee-dur, 12s) linear infinite both; }
.marquee.run[data-dir="right"] .marquee-track { flex-direction: row-reverse; animation: slide-right var(--marquee-dur, 12s) linear infinite both; }
@keyframes slide-left  { from { transform: translate3d(0,0,0); } to { transform: translate3d(calc(-1 * var(--travel, 300px)),0,0); } }
@keyframes slide-right { from { transform: translate3d(var(--travel, 300px),0,0); } to { transform: translate3d(0,0,0); } }
.marquee:hover .marquee-track, .marquee:focus-within .marquee-track { animation-play-state: paused; }
.marquee.suspend .marquee-track { animation: none !important; transform: translate3d(0,0,0) !important; }
.marquee.run .marquee-track { animation-play-state: running !important; }

/* 1.6.0 (2026-12-03): the skin's cassette (variant cassette): its size and places, a real cassette's proportions
   (100 : 63), 220 px wide at 100 % text. CHANGED (1.6.1): in a narrower place (the sidebar), smaller to fit: one unit,
   --cu, the smaller of a px at 100 % text and the bay's width / 232 (cqw: the bay is a container), every length in it.
   The packs and reels sit on the window's two spindles; a skin scales the packs (from progress) and turns the reels. */
.cassette-bay { container-type: inline-size; display: flex; justify-content: center; padding: calc(var(--lp-px) * 6) 0; }
.cassette {
  --cu: min(var(--lp-px), calc(100cqw / 232));
  position: relative;
  flex: none;
  width: calc(var(--cu) * 220);
  height: calc(var(--cu) * 139);
  box-sizing: border-box;
}
.cassette-label {
  position: absolute;
  top: calc(var(--cu) * 10);
  left: calc(var(--cu) * 14);
  right: calc(var(--cu) * 14);
  height: calc(var(--cu) * 42);
  display: grid;
  align-content: center;
  gap: calc(var(--cu) * 2);
  padding: 0 calc(var(--cu) * 30);   /* CHANGED (1.6.2): room for ✎ at its right (was 12) */
  cursor: default;
  box-sizing: border-box;
  overflow: hidden;
  text-align: center;
}
.label-title, .label-line { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.label-title { font-size: calc(var(--cu) * 15); line-height: 1.1; }
.label-line { font-size: calc(var(--cu) * 9); line-height: 1.1; }
.cassette-window {
  position: absolute;
  top: calc(var(--cu) * 62);
  left: calc(var(--cu) * 50);
  width: calc(var(--cu) * 120);
  height: calc(var(--cu) * 40);
  box-sizing: border-box;
  overflow: hidden;
}
/* The spindles: 30 and 90 across the window, 20 down */
.tape, .reel { position: absolute; box-sizing: border-box; }
.tape { top: calc(var(--cu) * -15); width: calc(var(--cu) * 70); height: calc(var(--cu) * 70); }
.tape.left { left: calc(var(--cu) * -5); }
.tape.right { left: calc(var(--cu) * 55); }
.reel { top: calc(var(--cu) * 7); width: calc(var(--cu) * 26); height: calc(var(--cu) * 26); }
.reel.left { left: calc(var(--cu) * 17); }
.reel.right { left: calc(var(--cu) * 77); }
/* NEW (1.6.2): the queue's buttons on the cassette: ✎ at the label's right; 🗑 on the bottom edge at the left, ➕ 💾 at
   the right (the window between them) */
.cassette .cassette-btn { position: absolute; width: calc(var(--cu) * 24); height: calc(var(--cu) * 24); font-size: calc(var(--cu) * 12); }
.cassette-rename { top: calc(var(--cu) * 9); right: calc(var(--cu) * 4); }
.cassette-clear { top: calc(var(--cu) * 108); left: calc(var(--cu) * 16); }
.cassette-add { top: calc(var(--cu) * 108); right: calc(var(--cu) * 44); }
.cassette-save { top: calc(var(--cu) * 108); right: calc(var(--cu) * 16); }
</style>