<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { WebSurface, WidgetWeb } from 'gexplorer/widgets'
import type { BugleItem } from '../model'
import { webReasonText } from '../reader'

// 0.6.0 (design batch C; Guillaume: "click on a news and it would expand so it can be read directly in the bugle"):
// the story's page over the paper (both pages when spread), in a web surface: the site as it serves it, its own
// sign-in for subscribers, recoloured to the theme. A strip above it (never over it: nothing of ours may cover a page)
// with Back, the outlet and the story, and Open in browser.
// 0.14.0: Clip keeps the story for later (the Clippings pages); clipped says it's kept
const props = defineProps<{ item: BugleItem; web: WidgetWeb; clipped?: boolean }>()
const emit = defineEmits<{ (event: 'close'): void; (event: 'browser', url: string): void; (event: 'clip'): void }>()

const frame = ref<HTMLElement | null>(null)
const state = ref<'opening' | 'open' | 'failed'>('opening')
const problem = ref('')
const address = ref(props.item.url)
let surface: WebSurface | null = null
let offNavigate: (() => void) | undefined
let disposed = false

async function open(): Promise<void> {
  await nextTick()
  if (!frame.value || disposed) return
  const result = await props.web.surface(frame.value, { url: props.item.url })
  if (disposed) { if (!('ok' in result)) result.dispose(); return }
  if ('ok' in result) {
    state.value = 'failed'
    problem.value = webReasonText(result.reason)
    return
  }
  surface = result
  state.value = 'open'
  offNavigate = result.onNavigate(url => { address.value = url })
  void result.recolour?.(true)
}

watch(() => props.item.url, async url => {
  address.value = url
  if (!surface) return
  const r = await surface.load(url)
  if (!r.ok) { state.value = 'failed'; problem.value = webReasonText(r.reason) }
  else state.value = 'open'
})

onMounted(open)
onBeforeUnmount(() => {
  disposed = true
  offNavigate?.()
  surface?.dispose()
  surface = null
})
</script>

<template>
  <section class="article-reader" data-gem-skin="reader" :data-gem-state="state" aria-label="Story">
    <header class="reader-bar" data-gem-skin="reader-bar">
      <button type="button" class="reader-back" @click="emit('close')">‹ Back to the paper</button>
      <div class="reader-title">
        <span class="article-source">{{ item.outlet ?? item.sourceTitle }}</span>
        <strong>{{ item.title }}</strong>
      </div>
      <div class="reader-actions">
        <button type="button" class="reader-clip" :aria-pressed="!!clipped" :data-gem-state="clipped ? 'on' : undefined" @click="emit('clip')">{{ clipped ? 'Clipped ✓' : 'Clip' }}</button>
        <button type="button" class="reader-browser" @click="emit('browser', address)">Open in browser</button>
      </div>
    </header>
    <div ref="frame" class="reader-frame" data-gem-skin="reader-frame">
      <p v-if="state === 'opening'" class="reader-note">Opening the page…</p>
      <div v-else-if="state === 'failed'" class="reader-note">
        <p>{{ problem }}</p>
        <button type="button" @click="emit('browser', item.url)">Open it in your browser</button>
      </div>
    </div>
  </section>
</template>
