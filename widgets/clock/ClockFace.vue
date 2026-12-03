<script setup lang="ts">
// CHANGED (0.12.0, 2026-11-29; GEM Shell's claude/clock-adaptation-design.md): TWO FACES, the skin picks. Both are
// drawn, as one skin variant (face: digital | analog): GEM Shell shows the one the worn skin chooses (digital, written
// first, when none does), so this file never knows which. Their colours are Clock's customize values (--my-*: entry.ts),
// their pictures skin slots (the dial, the hands, the pin, the digital panel). The renderers' own designs (nixie,
// matrix, flap) are gone: they come back as skins (GEM Shell's skins, second pass).
// The parent's attributes (a class: compact-timer-face, stopwatch-face) go on both faces.
// CHANGED (0.15.0, 2026-11-30; GEM Shell's claude/widget-contract-refactor-design.md): the face the skin chose is the
// one rendered (v-if on the context's variant: GEM Shell's single source of truth); the other isn't in the DOM. Its
// look, its colours and the variant's declaration: the <style skin> block below.
import { computed } from 'vue'
import { useGemContext } from 'gexplorer/widgets'

defineOptions({ inheritAttrs: false })
const ctx = useGemContext()
const props = defineProps<{ now: Date; showSeconds?: boolean; display?: string }>()
const h = computed(() => props.now.getHours())
const m = computed(() => props.now.getMinutes())
const s = computed(() => props.now.getSeconds())
const hourAngle = computed(() => ((h.value % 12) + m.value / 60) * 30)
const minuteAngle = computed(() => (m.value + s.value / 60) * 6)
const secondAngle = computed(() => s.value * 6)
/** 0.16.0: the digits' characters, one cell each. */
const chars = computed(() => [...digits.value])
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
  <!-- 0.15.0: the face the skin chose (the digital one, the first, when none does) -->
  <div v-if="ctx.variant.face === 'analog'" v-bind="$attrs" class="analog"
       data-gem-skin="dial" data-gem-skin-size="64-330" :class="{ readout: display !== undefined }" :aria-label="display === undefined ? 'Analog clock' : display">
    <i v-for="n in 60" :key="n" class="tick" :class="{ major: n % 5 === 0 }" :style="{ transform: `rotate(${n * 6}deg)` }" />
    <template v-if="display === undefined"><span v-for="n in 12" :key="`n${n}`" class="hour-number" :style="numberStyle(n)">{{ n }}</span><i class="hand hour" data-gem-skin="hand-hour" data-gem-skin-size="8-160" :style="{ transform: `translateX(-50%) rotate(${hourAngle}deg)` }" /><i class="hand minute" data-gem-skin="hand-minute" data-gem-skin-size="8-160" :style="{ transform: `translateX(-50%) rotate(${minuteAngle}deg)` }" /><i v-if="showSeconds !== false" class="hand second" data-gem-skin="hand-second" data-gem-skin-size="8-160" :style="{ transform: `translateX(-50%) rotate(${secondAngle}deg)` }" /><i class="pin" data-gem-skin="pin" data-gem-skin-size="4-40" /></template>
    <strong v-else class="digits">{{ digits }}</strong>
  </div>
  <div v-else v-bind="$attrs" class="digital" data-gem-skin-frame="panel" data-gem-skin-slice="12" data-gem-skin-size="32-600" :aria-label="digits">
    <!-- 0.16.0 (2026-12-01): a cell per character, so a skin can draw each one (a tube, a flap) and animate its change
         (digit:changed); a separator's cell is in the state colon or dot. Inline: as plain text without a skin -->
    <div class="digits" data-gem-skin="digits" aria-hidden="true"><span v-for="(c, i) in chars" :key="i" class="digit-cell" data-gem-skin="digit-cell" :data-gem-state="c === ':' ? 'colon' : c === '.' ? 'dot' : undefined"><span
      class="digit" data-gem-skin="digit">{{ c }}</span></span></div>
  </div>
</template>

<style scoped>
.analog { position:relative; width:min(82cqw,82cqh,330px); aspect-ratio:1; border:clamp(5px,2cqw,11px) solid var(--my-edge); border-radius:50%; color:var(--my-ticks); background:var(--my-dial); }   /* 0.13.0: its shadows: the default skin's (skin.css); its fill stays here (it can be glass) */
/* FIX (0.12.1): a tick is a line from the edge to the centre, turning at the centre; its mark is drawn at the edge
   (the long hour ticks turned around a point past the centre: their pivot was a percentage of their own length) */
.tick { position:absolute; top:3.5%; left:50%; width:1px; height:46.5%; transform-origin:50% 100%; background:linear-gradient(var(--my-ticks) 0 8.6%, transparent 0); opacity:.62; }
.tick.major { width:2px; background:linear-gradient(var(--my-ticks) 0 15%, transparent 0); opacity:.95; }
.hour-number { position:absolute; width:1.6em; height:1.6em; display:grid; place-items:center; font:600 clamp(10px,4cqw,18px)/1 ui-serif,Georgia,serif; transform:translate(-50%,-50%); }
/* 0.13.0: the hands' and the pin's colours and shadows are the default skin's (skin.css: following the hands' values);
   their shapes stay here (a rounded end, a round pin: not a skin's corners, which follow Roundness) */
.hand { position:absolute; z-index:2; bottom:50%; left:50%; width:clamp(3px,1cqw,6px); border-radius:99px; transform-origin:50% 100%; }
.hour { height:25%; }
.minute { height:36%; }
.second { z-index:3; width:2px; height:39%; }
.pin { position:absolute; z-index:4; top:50%; left:50%; width:7%; aspect-ratio:1; border-radius:50%; transform:translate(-50%,-50%); }
.analog.readout { display:grid; place-items:center; }
.analog.readout .digits { max-width:78%; color:var(--my-hour-hand); font:700 clamp(15px,7cqw,34px)/1 ui-monospace,SFMono-Regular,Consolas,monospace; font-variant-numeric:tabular-nums; text-align:center; }   /* 0.14.0: a readout's digits (not a slot yet): their own look here */
.digital { container-type:inline-size; position:relative; display:grid; min-width:0; place-items:center; padding:clamp(8px,4cqi,28px); overflow:hidden; border:1px solid var(--my-edge); border-radius:var(--my-corners); background:var(--my-panel); box-shadow:inset 0 1px #fff1,0 18px 36px #0005; }
.digits { position:relative; z-index:1; max-width:100%; font-size:calc(clamp(22px,19cqi,88px) * var(--gem-text-size, 1)); line-height:1; white-space:nowrap; }
.digit-cell { display:inline-block; }   /* 0.16.1: a box (it looks as inline text): a skin may give it a least width (min-width) and centre its character */
.digit { display:inline-block; }   /* 0.17.2: a box too (as inline text): a skin may turn its decorations in 3D (perspective: an inline element takes no transform) */   /* 0.14.0: the digital digits' colour, font, spacing and glow: the default skin's (slot digits); a skin may scale their size (-gem-text-size) */
</style>

<style skin>
/* 0.15.0: the faces' look (was skin.css and entry.ts's customize): what a skin changes */
@variant face "Face": digital "Digital", analog "Analog";

@colours digital "Digital face" at(.digital) when(face digital) {
    digit "Digits": theme(fg) on(panel);
    glow "Glow": theme(accent);
}
@colours analog "Analog face" at(.analog) glass when(face analog) {
    dial "Dial": fill theme(surface3);
    ticks "Ticks and numbers": theme(fg) on(dial);
    hour-hand "Hour hand": control theme(fg) on(dial);
    minute-hand "Minute hand": control theme(fg) on(dial);
    second-hand "Second hand": control theme(danger) on(dial);
}

dial { box-shadow: 0 14px 30px #00000088, inset 0 0 28px #00000044; }
hand-hour { background-color: var(--my-hour-hand); box-shadow: 0 2px 4px #00000066; }
hand-minute { background-color: var(--my-minute-hand); box-shadow: 0 2px 4px #00000066; }
hand-second { background-color: var(--my-second-hand); box-shadow: 0 2px 4px #00000066; }
pin { background-color: var(--my-second-hand); box-shadow: 0 1px 4px #00000099; }
digits {
    color: var(--my-digit);
    font-family: theme(font-mono);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    letter-spacing: 1px;
    text-shadow: 0 0 16px var(--my-glow);
}
</style>
