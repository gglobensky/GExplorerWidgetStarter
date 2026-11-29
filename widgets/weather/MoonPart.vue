<script setup lang="ts">
// NEW (1.6.0, 2026-11-28): Weather's moon phase as a part for another widget (entry.ts provides
// 'gem.clock.complication', id 'moon'): the clock's complication beside its dial. GEM Shell draws it over the
// clock's box from Weather's own code, running as Weather (sdk: Weather's, this part's own owner). It needs nothing:
// no network, no location, no settings (the date alone, moon.ts). Redrawn every hour; its timer ends with it.
// Its colours are the consumer's --part-* values when GEM Shell sets them (claude/widget-parts-design.md 4), the
// page's text colour until then.
import { computed, onBeforeUnmount, ref } from 'vue'
import { moonLitPath, moonPhase } from './moon'

// GEM Shell passes the host's name and its Text size to every part: not used here (the text follows the page's)
defineOptions({ inheritAttrs: false })
defineProps<{ hostName?: string; textScale?: number }>()

const now = ref(Date.now())
const timer = window.setInterval(() => { now.value = Date.now() }, 60 * 60 * 1000)
onBeforeUnmount(() => window.clearInterval(timer))

const moon = computed(() => moonPhase(now.value))
const lit = computed(() => moonLitPath(moon.value.phase))
const percent = computed(() => Math.round(moon.value.illumination * 100))
</script>

<template>
  <figure class="moon-part" :aria-label="`${moon.label}, ${percent} % lit`">
    <svg class="moon-disc" viewBox="0 0 100 100" aria-hidden="true">
      <circle class="moon-dark" cx="50" cy="50" r="46" />
      <path class="moon-lit" :d="lit" />
    </svg>
    <figcaption>
      <b>{{ moon.label }}</b>
      <span>{{ percent }} % lit</span>
    </figcaption>
  </figure>
</template>

<style scoped>
.moon-part {
  display: flex;
  align-items: center;
  gap: .6em;
  box-sizing: border-box;
  height: 100%;
  margin: 0;
  padding: .3em .5em;
  color: var(--part-fg, inherit);
  /* 1.6.1: a tile to look at: a click or double-click doesn't select its text */
  user-select: none;
}
.moon-disc { flex: none; height: min(100%, 2.6em); aspect-ratio: 1; }
.moon-dark { fill: color-mix(in oklab, var(--part-fg, currentColor) 16%, transparent); }
.moon-lit { fill: var(--part-fg, currentColor); }
figcaption { display: grid; min-width: 0; line-height: 1.2; }
figcaption b { overflow: hidden; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
figcaption span { color: var(--part-muted, inherit); font-size: .85em; opacity: .8; }
</style>
