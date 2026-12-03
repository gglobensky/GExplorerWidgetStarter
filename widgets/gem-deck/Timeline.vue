<script setup lang="ts">
// 1.3.0 (2026-12-02): the timeline, drawn from the widget's own elements (was a browser range input, which a skin can't
// reshape: GEM Shell's claude/widget-values-design.md, the cassette deck's AM / FM band). A slider for the keyboard and
// screen readers (role="slider", its value in words); a press or a drag seeks, the arrows move 5 s, Page keys 30 s,
// Home / End the ends.
//   band        the whole timeline (nothing by default; a skin may draw a dial's window)
//   band-ticks  an empty layer for art (a dial's scale)
//   band-track  the line it runs along
//   band-fill   what's played, from the left (its width: the widget's)
//   needle      where it is (its place: the widget's)
// NEW (1.6.0, 2026-12-03; GEM Shell's claude/cassette-deck-design.md 2): the skin's variant scale "minutes" adds a
// printed scale's numbers, which follow the track's length (a skin's own text can't):
//   band-mark   a minute's number at its place ("0", "1", "2"…: every 1, 2, 5, 10, 15, 30 or 60 minutes, 7 at most)
//   band-unit   "MIN", at the right
import { ref, computed } from 'vue'
import { useGemContext } from 'gexplorer/widgets'
import type { TooltipOptions } from 'gexplorer/widgets'
import { useSeek } from './useSeek'   // 1.6.1: its seeking, shared with the radio's dial

const props = defineProps<{
  currentTime: number
  duration: number
  disabled: boolean
  tooltip?: TooltipOptions | string
}>()
const emit = defineEmits<{ (e: 'seek', fraction: number): void }>()

const bandEl = ref<HTMLElement | null>(null)
const { dragging, pct, valueText, onPointerDown, onPointerMove, onPointerUp, onKey } = useSeek(bandEl, {
  currentTime: () => props.currentTime, duration: () => props.duration, disabled: () => props.disabled,
  seek: (f) => emit('seek', f),
})

// 1.6.0: the scale's numbers, when the skin asks for them (variant scale)
const ctx = useGemContext()
const scaled = computed(() => ctx.variant.scale === 'minutes')
const marks = computed(() => {
  const d = props.duration
  if (!scaled.value || !(d > 0)) return []
  const minutes = d / 60
  const step = [1, 2, 5, 10, 15, 30, 60].find(s => minutes / s <= 6) ?? 60
  const out: Array<{ m: number; at: string }> = []
  for (let m = 0; m * 60 <= d; m += step) out.push({ m, at: `${((m * 60) / d * 100).toFixed(3)}%` })
  return out
})
</script>

<template>
  <div
    ref="bandEl"
    class="band"
    :class="{ scaled }"
    data-gem-skin="band"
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
    <span class="band-ticks" data-gem-skin-layer="band-ticks" aria-hidden="true"></span>
    <template v-if="ctx.variant.scale === 'minutes'">
      <span v-for="k in marks" :key="k.m" class="band-mark" data-gem-skin="band-mark" data-gem-skin-decor aria-hidden="true" :style="{ left: k.at }">{{ k.m }}</span>
      <span class="band-unit" data-gem-skin="band-unit" data-gem-skin-decor aria-hidden="true">MIN</span>
    </template>
    <span class="band-track" data-gem-skin="band-track" data-gem-skin-decor aria-hidden="true"></span>
    <span class="band-fill" data-gem-skin="band-fill" data-gem-skin-decor :style="{ width: pct }" aria-hidden="true"></span>
    <span class="needle" data-gem-skin="needle" data-gem-skin-decor :style="{ left: pct }" aria-hidden="true"></span>
  </div>
</template>

<style scoped>
/* Structure: the band fills its row; a line through its middle (the skin paints it); the needle centred on its place */
.band {
  --lp-px: var(--gex-px, 1px);
  position: relative;
  flex: 1 1 auto;
  min-width: 48px;
  align-self: stretch;
  cursor: pointer;
  touch-action: none;
  outline-offset: 2px;
}
.band[aria-disabled="true"] { cursor: default; }
/* 1.6.0: with the scale's numbers, room for them above the line (a skin can't add room) */
.band.scaled { min-height: calc(var(--lp-px) * 30); }
.band-mark, .band-unit {
  position: absolute;
  top: calc(var(--lp-px) * 1);
  font-size: calc(var(--lp-px) * 8);
  line-height: 1;
  white-space: nowrap;
  pointer-events: none;
}
.band-mark { transform: translateX(-50%); }
.band-unit { top: auto; right: 0; bottom: calc(var(--lp-px) * 1); }   /* under the line: clear of the last number */
.band-ticks { position: absolute; inset: 0; pointer-events: none; }
.band-track {
  position: absolute;
  left: 0;
  right: 0;
  top: 50%;
  height: calc(var(--lp-px) * 4);
  transform: translateY(-50%);
  pointer-events: none;
}
.band-fill {
  position: absolute;
  left: 0;
  top: 50%;
  height: calc(var(--lp-px) * 4);
  transform: translateY(-50%);
  pointer-events: none;
}
.needle {
  position: absolute;
  top: 50%;
  width: calc(var(--lp-px) * 12);
  height: calc(var(--lp-px) * 12);
  margin-left: calc(var(--lp-px) * -6);
  transform: translateY(-50%);
  pointer-events: none;
}
</style>
