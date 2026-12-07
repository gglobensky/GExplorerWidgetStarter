import { ref, watch, type Ref } from 'vue'

// 0.27.0 (claude/gem-bugle-conversion-design.md §5, batch C4): the paper's quiet moments are states the skin animates,
// held a moment and let go, so a skin plays them once: a game just solved (`solved`), a story just in (`inked`, Widget.vue).
// Never on the first draw: a game already solved when its page opens doesn't glow again.

/** How long a moment's state is held (the skin's animation plays within it). */
export const MOMENT_MS = 1600

/** True for MOMENT_MS when <done> turns from false to true (not when it starts true). */
export function useJustDone(done: () => boolean): Ref<boolean> {
  const just = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  watch(done, (now, before) => {
    if (!now || before !== false) return
    just.value = true
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => { just.value = false }, MOMENT_MS)
  })
  return just
}

/** The states of an element, joined for data-gem-state (undefined when none). */
export function states(...names: Array<string | false | null | undefined>): string | undefined {
  const list = names.filter(Boolean)
  return list.length ? list.join(' ') : undefined
}
