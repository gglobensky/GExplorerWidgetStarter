<script setup lang="ts">
// widgets/gem-deck/RadioDial.vue
//
// NEW (1.6.1, 2026-12-03; GEM Shell's claude/cassette-deck-design.md 4): the small layout's radio (the skin's variant
// small "radio"): an old set's band dial, its needle at how far the track has played. A seek bar for the keyboard and
// screen readers, as the timeline (useSeek.ts). What a skin draws:
//   radio-dial                  the glass (its states: dragging)
//   radio-band.top / .middle / .bottom   three printed bands (empty: a skin prints them with its decorations' text)
//   radio-needle                the needle (its place: the widget's)
import { ref } from 'vue'
import type { TooltipOptions } from 'gexplorer/widgets'
import { useSeek } from './useSeek'

const props = defineProps<{ currentTime: number; duration: number; disabled: boolean; tooltip?: TooltipOptions | string }>()
const emit = defineEmits<{ (e: 'seek', fraction: number): void }>()

const dialEl = ref<HTMLElement | null>(null)
const { dragging, fraction, valueText, onPointerDown, onPointerMove, onPointerUp, onKey } = useSeek(dialEl, {
  currentTime: () => props.currentTime, duration: () => props.duration, disabled: () => props.disabled,
  seek: (f) => emit('seek', f),
})
</script>

<template>
  <div
    ref="dialEl"
    class="radio-dial"
    data-gem-skin="radio-dial"
    role="slider"
    aria-label="Position in the track"
    :aria-valuemin="0"
    :aria-valuemax="Math.round(duration || 0)"
    :aria-valuenow="Math.round(currentTime || 0)"
    :aria-valuetext="valueText"
    :aria-disabled="disabled ? 'true' : undefined"
    :tabindex="disabled ? -1 : 0"
    :data-gem-state="dragging ? 'dragging' : undefined"
    v-gex-tooltip="tooltip"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerUp"
    @keydown="onKey"
  >
    <span class="radio-band top" data-gem-skin="radio-band.top" data-gem-skin-decor aria-hidden="true"></span>
    <span class="radio-band middle" data-gem-skin="radio-band.middle" data-gem-skin-decor aria-hidden="true"></span>
    <span class="radio-band bottom" data-gem-skin="radio-band.bottom" data-gem-skin-decor aria-hidden="true"></span>
    <span class="radio-needle" data-gem-skin="radio-needle" data-gem-skin-decor :style="{ left: `calc(var(--lp-px) * 6 + (100% - var(--lp-px) * 12) * ${fraction})` }" aria-hidden="true"></span>
  </div>
</template>

<style scoped>
/* Structure (the needle runs over the bands' width): the glass fills its row, 3 bands stacked in it, the needle across all of them (at 100 % text: --lp-px) */
.radio-dial {
  --lp-px: var(--gex-px, 1px);
  position: relative;
  flex: 1 1 auto;
  min-width: calc(var(--lp-px) * 96);
  height: calc(var(--lp-px) * 50);
  box-sizing: border-box;
  overflow: hidden;
  cursor: pointer;
  touch-action: none;
}
.radio-dial[aria-disabled="true"] { cursor: default; }
.radio-band {
  position: absolute;
  left: calc(var(--lp-px) * 6);
  right: calc(var(--lp-px) * 6);
  height: calc(var(--lp-px) * 12);
  box-sizing: border-box;
  font-size: calc(var(--lp-px) * 8);
  line-height: calc(var(--lp-px) * 12);
  white-space: nowrap;   /* a band's printed line (its decorations' text) on one line, cut at the glass's edge */
  overflow: hidden;
  pointer-events: none;
}
.radio-band.top { top: calc(var(--lp-px) * 5); }
.radio-band.middle { top: calc(var(--lp-px) * 19); }
.radio-band.bottom { top: calc(var(--lp-px) * 33); }
.radio-needle {
  position: absolute;
  top: calc(var(--lp-px) * 2);
  bottom: calc(var(--lp-px) * 2);
  width: calc(var(--lp-px) * 3);
  margin-left: calc(var(--lp-px) * -1.5);
  pointer-events: none;
}
</style>
