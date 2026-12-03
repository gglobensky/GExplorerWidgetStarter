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
import { ref, computed } from 'vue'
import type { TooltipOptions } from 'gexplorer/widgets'

const props = defineProps<{
  currentTime: number
  duration: number
  disabled: boolean
  tooltip?: TooltipOptions | string
}>()
const emit = defineEmits<{ (e: 'seek', fraction: number): void }>()

const bandEl = ref<HTMLElement | null>(null)
const dragging = ref(false)
const fraction = computed(() => (props.duration > 0 ? Math.min(1, Math.max(0, props.currentTime / props.duration)) : 0))
const pct = computed(() => `${(fraction.value * 100).toFixed(3)}%`)

function fmt(sec: number) {
  if (!isFinite(sec) || sec < 0) return '0:00'
  const s = Math.floor(sec % 60)
  const m = Math.floor(sec / 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}
const valueText = computed(() => `${fmt(props.currentTime)} of ${fmt(props.duration || 0)}`)

function fractionAt(clientX: number): number {
  const r = bandEl.value?.getBoundingClientRect()
  if (!r || r.width <= 0) return 0
  return Math.min(1, Math.max(0, (clientX - r.left) / r.width))
}
function onPointerDown(e: PointerEvent) {
  if (props.disabled || e.button !== 0) return
  dragging.value = true
  bandEl.value?.setPointerCapture?.(e.pointerId)
  emit('seek', fractionAt(e.clientX))
}
function onPointerMove(e: PointerEvent) {
  if (dragging.value) emit('seek', fractionAt(e.clientX))
}
function onPointerUp(e: PointerEvent) {
  dragging.value = false
  bandEl.value?.releasePointerCapture?.(e.pointerId)
}
function onKey(e: KeyboardEvent) {
  if (props.disabled || !props.duration) return
  const by = (s: number) => Math.min(1, Math.max(0, (props.currentTime + s) / props.duration))
  const map: Record<string, number | undefined> = {
    ArrowRight: by(5), ArrowUp: by(5), ArrowLeft: by(-5), ArrowDown: by(-5),
    PageUp: by(30), PageDown: by(-30), Home: 0, End: 1,
  }
  const f = map[e.key]
  if (f === undefined) return
  e.preventDefault()
  e.stopPropagation()
  emit('seek', f)
}
</script>

<template>
  <div
    ref="bandEl"
    class="band"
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
