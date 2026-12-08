import { inject, watch, type Ref } from 'vue'
import type { WidgetSdk } from 'gexplorer/widgets'

// 0.27.0 (claude/gem-bugle-conversion-design.md §5, batch C4): the paper's quiet moments, for the skin to play once: a
// game just solved (`solved`), a story just in (`inked`, Widget.vue). Never on the first draw: a game already solved when
// its page opens doesn't glow again.
// 0.28.0 (GEM Shell 2026-12-07, claude/widget-moments-design.md): GEM Shell holds them (sdk.ui().moment): the Bugle only
// says what just happened, no timer of its own.

/** Moment <name> on <el> when <done> turns from false to true (not when it starts true). In a component's setup. */
export function useMomentWhen(done: () => boolean, name: string, el: Ref<Element | null | undefined>): void {
  const ui = inject<WidgetSdk | undefined>('widgetSdk', undefined)?.ui?.()
  watch(done, (now, before) => {
    if (now && before === false && el.value) ui?.moment?.(name, el.value)
  })
}

/** The states of an element, joined for data-gem-state (undefined when none). */
export function states(...names: Array<string | false | null | undefined>): string | undefined {
  const list = names.filter(Boolean)
  return list.length ? list.join(' ') : undefined
}
