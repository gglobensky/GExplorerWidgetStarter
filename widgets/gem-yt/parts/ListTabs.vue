<script setup lang="ts">
// The compact players' list tabs (CompactTiles in the sidebar, ToolbarPanel in the toolbar): Up next, Queue (while
// YouTube has one, with its count) and Description.
import type { ListTab } from './listTabs'

defineProps<{ tab: ListTab; queue?: string | null }>()
const emit = defineEmits<{ select: [tab: ListTab] }>()
</script>

<template>
  <div class="tabs" role="tablist">
    <button class="tab" data-gem-skin="tile-tab" role="tab" :aria-selected="tab === 'upNext'" @click="emit('select', 'upNext')">Up next</button>
    <button v-if="queue" class="tab" data-gem-skin="tile-tab" role="tab" :aria-selected="tab === 'queue'" @click="emit('select', 'queue')">
      Queue<span class="count">{{ queue }}</span>
    </button>
    <button class="tab" data-gem-skin="tile-tab" role="tab" :aria-selected="tab === 'description'"
            v-gex-tooltip="{ content: 'Description', detail: 'The channel, Subscribe, likes and the video’s description' }"
            @click="emit('select', 'description')">Description</button>
  </div>
</template>

<style scoped>
/* 0.28.0: the tabs' look is the skin's (tile-tab, selected); here the layout and the type */
.tabs { display: flex; flex: 0 1 auto; gap: 2px; min-width: 0; overflow-x: auto; scrollbar-width: none; }
.tab { flex: 0 0 auto; height: 22px; margin: 0; padding: 0 9px; border: 0; color: inherit; background: none;
  font-size: 11px; font-weight: 600; letter-spacing: .03em; text-transform: uppercase; cursor: pointer; appearance: none; }
.count { margin-left: 5px; color: var(--my-muted); font-weight: 500; }
</style>
