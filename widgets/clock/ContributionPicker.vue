<script setup lang="ts">
// NEW (0.11.5, 2026-11-28): the contributions' arranging, in a GEM Shell popover below "Arrange" (sdk.ui().openPopover):
// drawn above everything and kept on screen, so a short place (a stack's header taking room, a low grid row) never
// cuts it off, as the box hanging under the contributions did. Clock passes the lists and the actions; each change
// comes back through update() (Widget.vue).
// CHANGED (0.13.0): was ComplicationPicker.vue ("complications" are contributions).
// CHANGED (0.18.0, 2026-12-02; GEM Shell's conversion standard): its buttons are GEM Shell's (untagged: the popover wears
// the Clock's skin, so they're the Clock's gem-button), its tips GEM Shell's tooltips; "Saved for <skin> only" is gone
// (one arrangement since 0.12.0: the skin's name was never passed)
type Item = { id: string; label: string; from: string }
defineProps<{
  shown: Item[]
  hidden: Item[]
  max: number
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
      <button type="button" :disabled="index === 0" aria-label="Move up" v-gex-tooltip="'Move up'" @click="onMove(item.id, -1)">↑</button>
      <button type="button" :disabled="index === shown.length - 1" aria-label="Move down" v-gex-tooltip="'Move down'" @click="onMove(item.id, 1)">↓</button>
      <button type="button" aria-label="Hide" v-gex-tooltip="'Hide'" @click="onHide(item.id)">×</button>
    </div>
    <button v-for="item in hidden" :key="item.id" type="button" class="add" :disabled="shown.length >= max"
            v-gex-tooltip="shown.length >= max ? `${max} at most: hide one first` : undefined" @click="onAdd(item.id)">
      + {{ item.label }} <small>{{ item.from }}</small>
    </button>
  </div>
</template>

<style scoped>
.contribution-picker { display: grid; min-width: 14em; gap: .35em; padding: .5em; }
.row { display: grid; grid-template-columns: 1fr 2em 2em 2em; gap: .25em; align-items: center; }
.name { display: grid; min-width: 0; line-height: 1.2; }
.name b, .name small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.name b { font-weight: 600; }
small { opacity: .7; font-size: .85em; }
button { min-width: 0; padding: .3em .4em; }   /* 0.18.0: its look, the skin's (gem-button) */
.add { text-align: start; }
.empty { margin: 0; opacity: .7; }
</style>
