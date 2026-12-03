<script setup lang="ts">
// The volume slider, in the shell's popover (sdk.ui().openPopover, 2026-10-23): never clipped
// by the player's place, closed by a click elsewhere, Esc, or the 🔊 button again.
// useVolumePopover.ts opens it and keeps `volume` current (handle.update).
const props = defineProps<{
  volume: number
  onInput: (value: number) => void
  onMute?: () => void
  close: () => void
}>()

</script>

<template>
  <div class="vol-pop">
    <!-- 1.5.0 (2026-12-02): GEM Shell's slider (its look: the skin's gem-slider-*; was a browser range input) -->
    <gex-slider
      class="vol-vertical"
      vertical
      :min="0"
      :max="1"
      :step="0.01"
      aria-label="Volume"
      :value-text="`${Math.round(volume * 100)} %`"
      :model-value="volume"
      @update:model-value="onInput"
    />
    <span class="vol-pct">{{ Math.round(volume * 100) }}%</span>
    <button
      v-if="onMute"
      class="vol-mute"
      type="button"
      v-gex-tooltip="volume > 0 ? 'Mute' : 'Unmute'"
      @click="onMute()"
    >
      {{ volume > 0 ? '🔇' : '🔊' }}
    </button>
  </div>
</template>

<style scoped>
.vol-pop {
  --lp-px: var(--gex-px, 1px);   /* one px at 100 % Text size (it shows in the shell's popover, outside the player) */
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 8px 6px;
}
.vol-vertical { height: calc(var(--lp-px) * 120); }
.vol-pct { font-size: 11px; font-variant-numeric: tabular-nums; opacity: 0.8; min-width: 3.5ch; text-align: center; }
/* 1.4.1 (2026-12-02): GEM Shell's button (untagged: the popover wears GEM Deck's skin); here its size */
.vol-mute {
  width: calc(var(--lp-px) * 26); height: calc(var(--lp-px) * 22); padding: 0;
  font-family: inherit; font-size: inherit; cursor: pointer;
}
</style>
