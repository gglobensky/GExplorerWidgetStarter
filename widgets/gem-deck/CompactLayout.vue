<script setup lang="ts">
import { computed } from 'vue'
import { useGemContext } from 'gexplorer/widgets'
import type { TooltipOptions } from 'gexplorer/widgets'
import { useVolumePopover } from './useVolumePopover'
import RadioDial from './RadioDial.vue'   // 1.6.1: the radio's dial (1.6.0: was the timeline)
import { fmtTime } from './useSeek'

const props = defineProps<{
  current: any
  hasTracks: boolean
  isPlaying: boolean
  volume: number
  volumeIcon: string
  layoutClass?: string   // the width class; the compact strip doesn't style by it (Widget.vue doesn't pass it)
  playTooltip: TooltipOptions | string   // a text, or the tooltip's options (v-gex-tooltip takes both)
  isDropActive: boolean
  currentTime: number   // 1.6.0: the radio's band
  duration: number
}>()

const emit = defineEmits<{
  (e: 'click-pick'): void
  (e: 'vol-input', value: number): void
  (e: 'toggle-mute'): void
  (e: 'seek', fraction: number): void   // 1.6.0
}>()

// NEW (1.6.0, 2026-12-03; GEM Shell's claude/cassette-deck-design.md 4): a small radio when the skin asks for one
// (variant small "radio"): CHANGED (1.6.1) an old set's band dial under the title (RadioDial.vue), the same keys
const ctx = useGemContext()
const seekTip = computed(() => `${fmtTime(props.currentTime)} / ${fmtTime(props.duration || 0)}`)

// 🔊: the slider in the shell's popover (useVolumePopover.ts), as in the expanded layout
const volPop = useVolumePopover({
  volume: () => props.volume,
  onInput: (v) => emit('vol-input', v),
  onMute: () => emit('toggle-mute'),
})
</script>

<template>
  <!-- 1.3.0 (2026-12-02): the widget contract; its look is Widget.vue's <style skin> block (a skin may make it a small
       radio): this file's CSS is structure only -->
  <div
    class="compact"
    data-gem-skin="panel.compact"
    :data-gem-state="isDropActive ? 'drop-target' : undefined"
    :class="layoutClass"
  >
    <!-- Title strip with volume button at right -->
    <div class="compact-title" data-gem-skin="strip" v-gex-tooltip="playTooltip">
      <span class="title-text">{{ current?.name || 'No track' }}</span>
      <button
        class="btn vol-in-title"
        data-gem-skin="button.volume"
        :data-gem-state="volume === 0 || volPop.open.value ? 'on' : undefined"
        v-gex-tooltip="{ content: `Volume: ${Math.round(volume * 100)}%`, detail: 'Click to open volume slider' }"
        :aria-expanded="volPop.open.value ? 'true' : 'false'"
        @click.stop="volPop.toggle"
      >
        {{ volumeIcon }}
      </button>
    </div>

    <!-- 1.6.0: the radio's dial (variant small) -->
    <div v-if="ctx.variant.small === 'radio'" class="compact-band">
      <RadioDial :current-time="currentTime" :duration="duration" :disabled="!hasTracks || !duration" :tooltip="seekTip" @seek="f => emit('seek', f)" />
    </div>

    <!-- Single-row controls -->
    <div class="compact-controls">
      <!-- The play-pause command (entry.ts): a click runs it as Space does; the tooltip shows its keys -->
      <button class="btn" data-gem-skin="button.play" :data-gem-state="isPlaying ? 'on' : undefined"
              v-gex-command="{ id: 'play-pause', content: isPlaying ? 'Pause' : 'Play', detail: current?.name }" :disabled="!hasTracks">
        <span v-if="isPlaying">⏸</span><span v-else>▶</span>
      </button>
      <button class="btn" data-gem-skin="button.add" v-gex-tooltip="'Add files to the queue'" @click="emit('click-pick')">+</button>
    </div>
  </div>
</template>

<style scoped>
/* 1.3.0: structure only (the look: Widget.vue's <style skin>) */
.compact {
  --lp-px: var(--gex-px, 1px);   /* one px at 100 % Text size (ExpandedLayout.vue says why) */
  position: relative;
  overflow: visible;
  display: flex;
  flex-direction: column;
  gap: 6px;
  /* 1.0.7 (2026-11-14): never wider than the widget's box: every part may shrink */
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  color: var(--my-text);
  border: 1px solid transparent;
}

.compact-title {
  position: relative;
  text-align: center;
  font-weight: 600;
  padding: 2px calc(var(--lp-px) * 36);
  box-sizing: border-box;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  border: 1px solid transparent;
}

.compact-title .vol-in-title {
  position: absolute;
  right: 6px;
  /* CHANGED (2026-11-14): inside the strip whatever the text size */
  top: 2px;
  bottom: 2px;
  height: auto;
  padding: 0 6px;
}

.compact-band { display: flex; padding: 0 calc(var(--lp-px) * 6); }   /* 1.6.0: the radio's dial */

.compact-controls {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: var(--space-sm, 8px);
  align-items: stretch;
  justify-items: stretch;
}

.btn {
  font-family: inherit; font-size: inherit;   /* a <button> doesn't inherit the text size by itself */
  height: calc(var(--lp-px) * 28);
  box-sizing: border-box;
  min-width: 0;
  padding: 0 8px;
  border: 1px solid transparent;
  background: transparent;
  color: inherit;
  cursor: pointer;
}
.btn:disabled { cursor: not-allowed; }
</style>