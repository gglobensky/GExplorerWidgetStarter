<script setup lang="ts">
import { onUpdated, ref } from 'vue'
import { observeSize } from 'gexplorer/widgets'

// 0.5.2: a list that shows the items that fit whole and leaves the rest out (a story is never cut mid-line). It checks
// its own box (GEM Shell's observeSize) and again when its items change. An item doesn't come back until there's room.
// 0.13.2: `tag` (ul, ol…) for a list that fits
withDefaults(defineProps<{ tag?: string }>(), { tag: 'div' })
const root = ref<HTMLElement | null>(null)

function fit(): void {
  const el = root.value
  if (!el) return
  const items = Array.from(el.children) as HTMLElement[]
  for (const item of items) item.style.display = ''
  const room = el.clientHeight
  let full = false
  for (const item of items) {
    if (!full && item.offsetTop + item.offsetHeight > room + 1) full = true
    if (full) item.style.display = 'none'
  }
}

observeSize(root, () => fit())
onUpdated(fit)
</script>

<template>
  <component :is="tag" ref="root" class="fit-list"><slot /></component>
</template>
