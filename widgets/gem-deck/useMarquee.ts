// useMarquee.ts - Marquee scroll logic for current track title
import { ref, watch, computed, onMounted, onBeforeUnmount, nextTick, type Ref } from 'vue'
import { observeSize } from 'gexplorer/widgets'

export function useMarquee(
  currentTitle: Ref<string>,
  layoutClass: Ref<string>,
  resizePhase: Ref<string | undefined>,
  config?: Ref<Record<string, any> | undefined>
) {
  const marqueeBox = ref<HTMLElement | null>(null)
  const marqueeCopy = ref<HTMLElement | null>(null)
  const marqueeOn = ref(false)
  
  const prefersReduced = ref(false)
  const respectReduced = computed(() => config?.value?.respectReducedMotion ?? false)
  const marqueeDir = computed(() => config?.value?.marqueeDirection ?? 'right')
  const marqueeSpeed = computed(() => Number(config?.value?.marqueeSpeed ?? 35))
  
  // 1.6.4 (2026-12-03): the box and the text through GEM Shell's observeSize (with the widget's box); was its own
  // ResizeObserver, observed and unobserved as the marquee ran
  observeSize(marqueeBox, () => rafBatchIfIdle(updateMarquee))
  observeSize(marqueeCopy, () => rafBatchIfIdle(updateMarquee))
  let rafId = 0
  
  function rafBatchIfIdle(fn: () => void) {
    if (resizePhase.value === 'active') {
        // do not measure or set styles; just suspend
        marqueeOn.value = false
        return
    }
    if (rafId) return
    rafId = requestAnimationFrame(() => {
      rafId = 0
      fn()
    })
  }
  
  function updateMarquee() {
    if (resizePhase.value === 'active') return
    
    const box = marqueeBox.value
    const copy = marqueeCopy.value
    if (!box || !copy) {
      marqueeOn.value = false
      return
    }
    
    const dir = marqueeDir.value
    const boxW = Math.round(box.clientWidth)
    const copyW = Math.ceil(copy.scrollWidth)
    const needs = (!respectReduced.value || !prefersReduced.value) && copyW > boxW + 1
    
    // Set direction attribute for CSS keyframe selection
    if (box.getAttribute('data-dir') !== dir) {
      box.setAttribute('data-dir', dir)
    }
    
    marqueeOn.value = needs
    
    if (!needs) {
      // Stop animation
      const track = box.querySelector('.marquee-track') as HTMLElement | null
      if (track) {
        track.style.animation = 'none'
        track.style.transform = 'translate3d(0,0,0)'
        requestAnimationFrame(() => {
          if (track) track.style.animation = ''
        })
      }
      return
    }
    
    // Compute animation
    const GAP_PX = Math.round(Math.max(28, boxW))
    const travel = copyW + GAP_PX
    const speed = Math.max(10, Number(marqueeSpeed.value || 35))
    const durSec = travel / speed
    
    // Apply CSS vars
    box.style.setProperty('--gap', `${GAP_PX}px`)
    box.style.setProperty('--travel', `${travel}px`)
    box.style.setProperty('--marquee-dur', `${durSec.toFixed(3)}s`)
  }
  
  // Watch resize phase
  watch(() => resizePhase.value, phase => {
    if (phase === 'active') {
      marqueeOn.value = false
    } else {
      rafBatchIfIdle(updateMarquee)
    }
  })
  
  // Watch dependencies
  watch(
    [currentTitle, () => layoutClass.value],
    () => { rafBatchIfIdle(updateMarquee) },
    { flush: 'post', immediate: true }
  )
  
  // Watch refs
  watch([marqueeBox, marqueeCopy], () => {
    rafBatchIfIdle(updateMarquee)
  }, { flush: 'post' })
  
  onMounted(() => {
    // Check for reduced motion preference
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (mq) {
      prefersReduced.value = mq.matches
      const onChange = (e: MediaQueryListEvent) => {
        prefersReduced.value = e.matches
        rafBatchIfIdle(updateMarquee)
      }
      mq.addEventListener?.('change', onChange)
      
      onBeforeUnmount(() => mq.removeEventListener?.('change', onChange))
    }
    
    // Initial update
    nextTick(() => {
      rafBatchIfIdle(updateMarquee)
    })
  })
  
  onBeforeUnmount(() => {
    if (rafId) cancelAnimationFrame(rafId)
  })
  
  // Template ref setters (rock-solid)
  function setMarqueeBox(el: Element | null) {
    marqueeBox.value = (el as HTMLElement) || null
  }
  
  function setMarqueeCopy(el: Element | null) {
    marqueeCopy.value = (el as HTMLElement) || null
  }
  
  return {
    marqueeBox,
    marqueeCopy,
    marqueeOn,
    marqueeDir,
    setMarqueeBox,
    setMarqueeCopy
  }
}