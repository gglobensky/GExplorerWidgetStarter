<script setup lang="ts">
// CHANGED (0.12.0, 2026-11-29; GEM Shell's claude/clock-adaptation-design.md): TWO FACES, the skin picks. Both are
// drawn, as one skin variant (face: digital | analog): GEM Shell shows the one the worn skin chooses (digital, written
// first, when none does), so this file never knows which. Their colours are Clock's customize values (--my-*: entry.ts),
// their pictures skin slots (the dial, the hands, the pin, the digital panel). The renderers' own designs (nixie,
// matrix, flap) are gone: they come back as skins (GEM Shell's skins, second pass).
// The parent's attributes (a class: compact-timer-face, stopwatch-face) go on both faces.
import { computed } from 'vue'

defineOptions({ inheritAttrs: false })
const props = defineProps<{ now: Date; showSeconds?: boolean; display?: string }>()
const h = computed(() => props.now.getHours())
const m = computed(() => props.now.getMinutes())
const s = computed(() => props.now.getSeconds())
const hourAngle = computed(() => ((h.value % 12) + m.value / 60) * 30)
const minuteAngle = computed(() => (m.value + s.value / 60) * 6)
const secondAngle = computed(() => s.value * 6)
const digits = computed(() => {
  if (props.display !== undefined) return props.display
  const hh = String(h.value).padStart(2, '0'), mm = String(m.value).padStart(2, '0'), ss = String(s.value).padStart(2, '0')
  return props.showSeconds === false ? `${hh}:${mm}` : `${hh}:${mm}:${ss}`
})
function numberStyle(n: number) {
  const angle = n * Math.PI / 6
  return { left: `${50 + Math.sin(angle) * 39}%`, top: `${50 - Math.cos(angle) * 39}%` }
}
</script>

<template>
  <!-- The digital face first: the one shown when no skin chooses -->
  <div v-bind="$attrs" class="digital" data-gem-skin-variant="face" data-gem-skin-option="digital" data-gem-skin-variant-label="Face"
       data-gem-skin-frame="panel" data-gem-skin-slice="12" data-gem-skin-size="32-600" data-gem-skin-label="Digital panel" :aria-label="digits">
    <div class="digits">{{ digits }}</div>
  </div>
  <div v-bind="$attrs" class="analog" data-gem-skin-variant="face" data-gem-skin-option="analog"
       data-gem-skin="dial" data-gem-skin-size="64-330" data-gem-skin-label="Analog dial" :class="{ readout: display !== undefined }" :aria-label="display === undefined ? 'Analog clock' : display">
    <i v-for="n in 60" :key="n" class="tick" :class="{ major: n % 5 === 0 }" :style="{ transform: `rotate(${n * 6}deg)` }" />
    <template v-if="display === undefined"><span v-for="n in 12" :key="`n${n}`" class="hour-number" :style="numberStyle(n)">{{ n }}</span><i class="hand hour" data-gem-skin="hand-hour" data-gem-skin-size="8-160" data-gem-skin-label="Hour hand" :style="{ transform: `translateX(-50%) rotate(${hourAngle}deg)` }" /><i class="hand minute" data-gem-skin="hand-minute" data-gem-skin-size="8-160" data-gem-skin-label="Minute hand" :style="{ transform: `translateX(-50%) rotate(${minuteAngle}deg)` }" /><i v-if="showSeconds !== false" class="hand second" data-gem-skin="hand-second" data-gem-skin-size="8-160" data-gem-skin-label="Second hand" :style="{ transform: `translateX(-50%) rotate(${secondAngle}deg)` }" /><i class="pin" data-gem-skin="pin" data-gem-skin-size="4-40" data-gem-skin-label="Centre pin" /></template>
    <strong v-else class="digits">{{ digits }}</strong>
  </div>
</template>

<style scoped>
.analog { position:relative; width:min(82cqw,82cqh,330px); aspect-ratio:1; border:clamp(5px,2cqw,11px) solid var(--my-edge); border-radius:50%; color:var(--my-ticks); background:var(--my-dial); box-shadow:0 14px 30px #0008,inset 0 0 28px #0004; }
/* FIX (0.12.1): a tick is a line from the edge to the centre, turning at the centre; its mark is drawn at the edge
   (the long hour ticks turned around a point past the centre: their pivot was a percentage of their own length) */
.tick { position:absolute; top:3.5%; left:50%; width:1px; height:46.5%; transform-origin:50% 100%; background:linear-gradient(var(--my-ticks) 0 8.6%, transparent 0); opacity:.62; }
.tick.major { width:2px; background:linear-gradient(var(--my-ticks) 0 15%, transparent 0); opacity:.95; }
.hour-number { position:absolute; width:1.6em; height:1.6em; display:grid; place-items:center; font:600 clamp(10px,4cqw,18px)/1 ui-serif,Georgia,serif; transform:translate(-50%,-50%); }
.hand { position:absolute; z-index:2; bottom:50%; left:50%; width:clamp(3px,1cqw,6px); border-radius:99px; transform-origin:50% 100%; box-shadow:0 2px 4px #0006; }
.hour { height:25%; background:var(--my-hour-hand); }
.minute { height:36%; background:var(--my-minute-hand); }
.second { z-index:3; width:2px; height:39%; background:var(--my-second-hand); }
.pin { position:absolute; z-index:4; top:50%; left:50%; width:7%; aspect-ratio:1; border-radius:50%; background:var(--my-second-hand); transform:translate(-50%,-50%); box-shadow:0 1px 4px #0009; }
.analog.readout { display:grid; place-items:center; }
.analog.readout .digits { max-width:78%; color:var(--my-hour-hand); font-size:clamp(15px,7cqw,34px); text-align:center; text-shadow:none; }
.digital { container-type:inline-size; position:relative; display:grid; min-width:0; place-items:center; padding:clamp(8px,4cqi,28px); overflow:hidden; border:1px solid var(--my-edge); border-radius:var(--my-corners); background:var(--my-panel); box-shadow:inset 0 1px #fff1,0 18px 36px #0005; }
.digits { position:relative; z-index:1; max-width:100%; color:var(--my-digit); font:700 clamp(22px,19cqi,88px)/1 ui-monospace,SFMono-Regular,Consolas,monospace; font-variant-numeric:tabular-nums; letter-spacing:.015em; text-shadow:0 0 16px var(--my-glow); white-space:nowrap; }
</style>
