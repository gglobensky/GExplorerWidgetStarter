// widgets/gem-deck/useSeek.ts
//
// NEW (1.6.1, 2026-12-03): a seek bar's behaviour, shared by the timeline (Timeline.vue) and the radio's dial
// (RadioDial.vue): where the track is (a fraction, a CSS %, its value in words), a press or a drag seeks (pointer
// capture), the arrows move 5 s, Page keys 30 s, Home / End the ends. The element is the caller's (role="slider").
import { computed, ref, type Ref } from 'vue'

export type SeekSource = {
  currentTime: () => number
  duration: () => number
  disabled: () => boolean
  seek: (fraction: number) => void
}

export function fmtTime(sec: number) {
  if (!isFinite(sec) || sec < 0) return '0:00'
  return `${Math.floor(sec / 60)}:${Math.floor(sec % 60).toString().padStart(2, '0')}`
}

export function useSeek(el: Ref<HTMLElement | null>, src: SeekSource) {
  const dragging = ref(false)
  const fraction = computed(() => {
    const d = src.duration()
    return d > 0 ? Math.min(1, Math.max(0, src.currentTime() / d)) : 0
  })
  const pct = computed(() => `${(fraction.value * 100).toFixed(3)}%`)
  const valueText = computed(() => `${fmtTime(src.currentTime())} of ${fmtTime(src.duration() || 0)}`)

  function fractionAt(clientX: number): number {
    const r = el.value?.getBoundingClientRect()
    if (!r || r.width <= 0) return 0
    return Math.min(1, Math.max(0, (clientX - r.left) / r.width))
  }
  function onPointerDown(e: PointerEvent) {
    if (src.disabled() || e.button !== 0) return
    dragging.value = true
    el.value?.setPointerCapture?.(e.pointerId)
    src.seek(fractionAt(e.clientX))
  }
  function onPointerMove(e: PointerEvent) {
    if (dragging.value) src.seek(fractionAt(e.clientX))
  }
  function onPointerUp(e: PointerEvent) {
    dragging.value = false
    el.value?.releasePointerCapture?.(e.pointerId)
  }
  function onKey(e: KeyboardEvent) {
    const d = src.duration()
    if (src.disabled() || !d) return
    const by = (s: number) => Math.min(1, Math.max(0, (src.currentTime() + s) / d))
    const map: Record<string, number | undefined> = {
      ArrowRight: by(5), ArrowUp: by(5), ArrowLeft: by(-5), ArrowDown: by(-5),
      PageUp: by(30), PageDown: by(-30), Home: 0, End: 1,
    }
    const f = map[e.key]
    if (f === undefined) return
    e.preventDefault()
    e.stopPropagation()
    src.seek(f)
  }
  return { dragging, fraction, pct, valueText, onPointerDown, onPointerMove, onPointerUp, onKey }
}
