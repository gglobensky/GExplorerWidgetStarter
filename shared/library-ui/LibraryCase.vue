<script setup lang="ts" generic="T extends LibraryItem">
// One box on a shelf (2.0.0, 2026-10-31): any item, in the box style of its kind (variant). What sits on the box
// is the widget's: the `marks` slot is drawn over the artwork (the Video Club's watched mark and progress bar, the
// Game Library's store stickers and Play button).
// 3.6.0: tag (a label on the shelf's edge under the box: "37 h played") and pick (a handwritten staff-pick card leaning
// on it: "Staff pick!\n94% of players loved it", the first line bold), both the widget's words (LibraryFloor tagFor,
// pickFor).
// 3.9.0: variant 'video', a DVD case lying on its side: the art (16:9) under the case's sleeve, a printed band under it
// with the title and the caption (the cover's own type), the spine on its left. Same click, same events.
// 4.2.0: a box is a box: its front (the shell), its spine (the title printed down it) and its top edge, folded back in
// 3D (glu-case-box); it stands turned on the shelf (--glu-case-turn) and slides out face-on when pointed at.
// 4.5.0 (Guillaume: the angle from the skin): the box is a skin slot (case-box, decor: hovered with its button), its turn
// on the shelf the skin's (Motion ▸ Turn ▸ Swing; the default skin's 14°, LibraryFloor's block), face-on when pointed at
// or in the widget's state `out` (selected, or focused from the keyboard). The staff pick is a slot too (case-pick):
// a skin restyles or hides it. Both drawn by GEM Shell's skin; the slide toward you (translateZ) stays the case's own.
import { computed, ref } from 'vue'
import ArtworkFrame from './ArtworkFrame.vue'
import { formatYear, type LibraryCaseVariant, type LibraryItem } from './types'

const props = withDefaults(defineProps<{
  item: T
  selected?: boolean
  variant?: LibraryCaseVariant
  /** The line under the title (2.1.0). Default: the year ("Year unknown" without one). */
  caption?: (item: T) => string
  /** 3.6.0: the label on the shelf's edge under the box. */
  tag?: string
  /** 3.6.0: a staff-pick card's words (lines split by \n; the first one bold). */
  pick?: string
}>(), { selected: false, variant: 'dvd' })
const pickLines = computed(() => props.pick ? props.pick.split('\n').filter(Boolean).slice(0, 3) : [])
const label = computed(() => [captionText.value, props.tag, props.pick?.replace(/\n/g, ': ')].filter(Boolean).join(', '))
const captionText = computed(() => props.caption ? props.caption(props.item) : formatYear(props.item.year))
/** 4.5.0: focused from the keyboard (the box comes out, as when pointed at) */
const keyFocus = ref(false)
/** 4.5.0: the case's states for its skin: its kind (bigbox, video), and `out` while selected or focused */
const skinState = computed(() => [props.variant !== 'dvd' ? props.variant : '', props.selected || keyFocus.value ? 'out' : ''].filter(Boolean).join(' ') || undefined)
function onFocus(event: FocusEvent): void {
  const el = event.target as HTMLElement | null
  try { keyFocus.value = !!el?.matches(':focus-visible') } catch { keyFocus.value = false }
}
const emit = defineEmits<{ (e: 'open', item: T): void; (e: 'menu', item: T, event: MouseEvent): void }>()
defineSlots<{ marks?: (props: { item: T }) => any }>()
</script>

<template>
  <button
    class="glu-case"
    type="button"
    data-gem-skin="case"
    :data-gem-state="skinState"
    :data-item-id="item.id"
    :class="[{ selected }, variant !== 'dvd' ? `glu-case-${variant}` : '']"
    :aria-label="label ? `Open ${item.title}, ${label}` : `Open ${item.title}`"
    @click="emit('open', item)"
    @contextmenu.prevent.stop="emit('menu', item, $event)"
    @focus="onFocus"
    @blur="keyFocus = false"
  >
    <span class="glu-case-body">
      <span class="glu-case-copy">
        <strong>{{ item.title }}</strong>
        <small v-if="captionText">{{ captionText }}</small>
      </span>
      <span class="glu-case-box" data-gem-skin="case-box" data-gem-skin-decor>
        <span class="glu-case-shell">
          <span v-if="variant === 'video'" class="glu-case-art"><ArtworkFrame :artwork="item.artwork" :alt="`${item.title} artwork`" /><slot name="marks" :item="item" /></span>
          <ArtworkFrame v-else :artwork="item.artwork" :alt="`${item.title} artwork`" />
          <span v-if="variant === 'video'" class="glu-case-band" aria-hidden="true"><b>{{ item.title }}</b><small v-if="captionText">{{ captionText }}</small></span>
          <span class="glu-case-shine" aria-hidden="true"></span>
          <slot v-if="variant !== 'video'" name="marks" :item="item" />
        </span>
        <span class="glu-case-spine" data-gem-skin="case-spine" aria-hidden="true"><b>{{ item.title }}</b></span>
        <span class="glu-case-top" data-gem-skin="case-edge" aria-hidden="true"></span>
        <!-- 4.4.2: on the box, just in front of its face (was beside it, flat: the turned box came through it) -->
        <span v-if="pickLines.length" class="glu-case-pick" data-gem-skin="case-pick" data-gem-skin-decor aria-hidden="true"><b>{{ pickLines[0] }}</b><template v-for="(line, i) in pickLines.slice(1)" :key="i"><br />{{ line }}</template></span>
      </span>
    </span>
    <span v-if="tag" class="glu-case-tag" aria-hidden="true">{{ tag }}</span>
  </button>
</template>
