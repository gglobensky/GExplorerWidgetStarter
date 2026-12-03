<script setup lang="ts">
// NEW (0.11.5, 2026-11-28): the contributions' arranging, in a GEM Shell popover below "Arrange" (sdk.ui().openPopover):
// drawn above everything and kept on screen, so a short place (a stack's header taking room, a low grid row) never
// cuts it off, as the box hanging under the contributions did. Clock passes the lists and the actions; each change
// comes back through update() (Widget.vue).
// CHANGED (0.13.0): was ComplicationPicker.vue ("complications" are contributions).
type Item = { id: string; label: string; from: string }
defineProps<{
  shown: Item[]
  hidden: Item[]
  max: number
  skinName: string
  onMove: (id: string, delta: number) => void
  onHide: (id: string) => void
  onAdd: (id: string) => void
  close: () => void
}>()
</script>

<template>
  <div class="contribution-picker">
    <p v-if="!shown.length" class="empty">No contribution shown.</p>
    <div v-for="(item, index) in shown" :key="item.id" class="row">
      <span class="name"><b>{{ item.label }}</b><small>{{ item.from }}</small></span>
      <button type="button" :disabled="index === 0" title="Move up" aria-label="Move up" @click="onMove(item.id, -1)">↑</button>
      <button type="button" :disabled="index === shown.length - 1" title="Move down" aria-label="Move down" @click="onMove(item.id, 1)">↓</button>
      <button type="button" title="Hide" aria-label="Hide" @click="onHide(item.id)">×</button>
    </div>
    <button v-for="item in hidden" :key="item.id" type="button" class="add" :disabled="shown.length >= max"
            :title="shown.length >= max ? `${max} at most: hide one first` : undefined" @click="onAdd(item.id)">
      + {{ item.label }} <small>{{ item.from }}</small>
    </button>
    <small class="note">Saved for {{ skinName }} only</small>
  </div>
</template>

<style scoped>
.contribution-picker { display: grid; min-width: 14em; gap: .35em; padding: .5em; }
.row { display: grid; grid-template-columns: 1fr 2em 2em 2em; gap: .25em; align-items: center; }
.name { display: grid; min-width: 0; line-height: 1.2; }
.name b, .name small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.name b { font-weight: 600; }
small { opacity: .7; font-size: .85em; }
button {
  min-width: 0;
  padding: .3em .4em;
  border: 1px solid color-mix(in oklab, currentColor 25%, transparent);
  border-radius: .3em;
  color: inherit;
  background: color-mix(in oklab, currentColor 6%, transparent);
  font: inherit;
  cursor: pointer;
}
button:hover:not(:disabled) { background: color-mix(in oklab, currentColor 14%, transparent); }
button:disabled { opacity: .35; cursor: default; }
.add { text-align: start; }
.empty { margin: 0; opacity: .7; }
.note { text-align: end; }
</style>
