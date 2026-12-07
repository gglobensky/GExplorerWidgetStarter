<script setup lang="ts">
// GEM YT 1.0, part 2 (2026-11-24): Feed, a GEM page. What's new for you, in three sections: Since you were here (your
// channels' videos since your last visit, the ones you haven't watched), the latest from your channels (YouTube's
// subscriptions feed; the bar's Tag narrows both to a tag), and You may like (YouTube's recommendations, without your
// own channels: Discover learns from the same list). A video plays in the watch page's tiles; its channel's name opens
// its videos. Two rows of each at first ("Show all N"); the spacing is the hub grid's (12 px at most).
import { computed, inject, reactive } from 'vue'
import type { WidgetSdk } from 'gexplorer/widgets'
import { clock } from '../core/items'
import type { FeedSection, VideoCard } from './cards'
import { hubGap } from './hubGrid'

const props = defineProps<{
  sections: FeedSection[]
  /** 0.9.0 (a channel's page): every card at once, no "Show all" */
  all?: boolean
  /** 0.9.0: a "More videos" button after the sections (busy: being read) */
  more?: { label: string; busy?: boolean } | null
}>()
const emit = defineEmits<{ play: [id: string]; openChannel: [id: string]; shown: [sectionId: string, count: number]; refresh: []; more: [] }>()

const sdk = inject<WidgetSdk>('widgetSdk')
const gap = hubGap(sdk, 4, 12, 10)
const FIRST = 8
const open = reactive(new Set<string>())
function showAll(s: FeedSection) {
  open.add(s.id)
  emit('shown', s.id, s.cards.length)
}
const visible = computed(() => props.sections.map(s => ({ s, cards: props.all || open.has(s.id) ? s.cards : s.cards.slice(0, FIRST) })))
const badge = (c: VideoCard) => (c.live ? 'LIVE' : c.length ? clock(c.length) : '')
</script>

<template>
  <div data-gem-skin="page" class="feed" :style="{ padding: `${gap}px`, gap: `${gap * 2}px` }">
    <section v-for="{ s, cards } in visible" :key="s.id" class="section" :aria-label="s.title">
      <header class="head">
        <h2>{{ s.title }}</h2>
        <span v-if="s.note" class="note">{{ s.note }}</span>
        <span v-if="s.reading" class="note">Reading…</span>
      </header>
      <p v-if="!s.cards.length && !s.reading" class="empty">{{ s.empty }}</p>
      <div class="cards" :style="{ gap: `${gap}px` }">
        <article v-for="c in cards" :key="c.id" class="card" data-gem-skin="video-card" :data-gem-key="c.id">
          <button class="thumb" data-gem-skin="thumb" :data-gem-state="c.coming && !c.thumb ? 'loading' : undefined" :data-gem-value="c.thumb" v-gex-tooltip="`Play ${c.title}`"
                  :style="c.thumb ? { backgroundImage: `url(&quot;${c.thumb}&quot;)` } : undefined" @click="emit('play', c.id)">
            <span v-if="badge(c)" class="badge" data-gem-skin="badge" :data-gem-state="c.live ? 'live' : undefined">{{ badge(c) }}</span>
            <span v-if="c.watched" class="watched" :style="{ width: `${Math.min(100, c.watched)}%` }"></span>
          </button>
          <div class="meta">
            <span class="avatar" data-gem-skin="avatar" :data-gem-value="c.avatar"><img v-if="c.avatar" :src="c.avatar" alt="" draggable="false" /></span>
            <div class="text">
              <button class="title" data-gem-skin="video-title" v-gex-tooltip="c.title" @click="emit('play', c.id)">{{ c.title }}</button>
              <button v-if="c.channelName && c.channelId" class="channel" data-gem-skin="channel-link" v-gex-tooltip="`${c.channelName}: its videos`" @click="emit('openChannel', c.channelId)">{{ c.channelName }}</button>
              <span v-else-if="c.channelName" class="channel plain">{{ c.channelName }}</span>
              <span v-if="c.line" class="line">{{ c.line }}</span>
            </div>
          </div>
        </article>
        <!-- while the first videos are read: placeholder cards (the grid's shape at once) -->
        <article v-for="n in (s.reading && !s.cards.length ? 8 : 0)" :key="`placeholder-${n}`" class="card placeholder" aria-hidden="true">
          <div class="thumb" data-gem-skin="thumb" data-gem-state="loading"></div>
          <div class="meta"><span class="avatar" data-gem-skin="avatar"></span><div class="text"><span class="bar"></span><span class="bar short"></span></div></div>
        </article>
      </div>
      <button v-if="!all && !open.has(s.id) && s.cards.length > FIRST" class="more" data-gem-skin="more" @click="showAll(s)">Show all {{ s.cards.length }}</button>
    </section>
    <button v-if="more" class="more" data-gem-skin="more" :disabled="more.busy" @click="emit('more')">{{ more.busy ? 'Reading…' : more.label }}</button>
  </div>
</template>

<style scoped>
/* 0.26.0: the look is the skin's (page, thumb and its loading shimmer, badge and live, avatar, video-title,
   channel-link, more); here the layout, the watched bar in the accent and the placeholders' lines */
.feed { display: flex; flex-direction: column; height: 100%; min-height: 0; overflow: auto; box-sizing: border-box; }
.section { display: flex; flex-direction: column; gap: 10px; }
.head { display: flex; flex-wrap: wrap; gap: 4px 12px; align-items: baseline; }
.head h2 { margin: 0; font-size: 15px; font-weight: 800; }
.note { color: var(--my-muted); font-size: 11px; }
.empty { margin: 0; color: var(--my-muted); font-size: 12px; }
.cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); }
.card { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.thumb { position: relative; aspect-ratio: 16 / 9; margin: 0; padding: 0; overflow: hidden; border: 0; background: none; background-position: center; background-size: cover; background-repeat: no-repeat;
  cursor: pointer; appearance: none; }
.placeholder .bar { display: block; height: 10px; margin: 3px 0; border-radius: 5px; background: color-mix(in srgb, var(--my-text) 8%, transparent); }
.placeholder .bar.short { width: 55%; }
.badge { position: absolute; right: 6px; bottom: 6px; padding: 1px 5px; font-size: 11px; font-weight: 700; }
.watched { position: absolute; left: 0; bottom: 0; height: 3px; background: var(--my-accent); }
.meta { display: flex; gap: 8px; min-width: 0; }
.avatar { flex: 0 0 auto; width: 32px; height: 32px; overflow: hidden; }
.avatar img { width: 100%; height: 100%; object-fit: cover; }
.text { display: grid; gap: 2px; min-width: 0; }
.title { display: -webkit-box; overflow: hidden; margin: 0; padding: 0; border: 0; color: inherit; background: none; font: inherit; font-size: 13px; font-weight: 700; line-height: 1.3; text-align: left;
  -webkit-box-orient: vertical; -webkit-line-clamp: 2; cursor: pointer; appearance: none; }
.channel { justify-self: start; max-width: 100%; overflow: hidden; margin: 0; padding: 0; border: 0; color: var(--my-muted); background: none; font: inherit; font-size: 12px; text-align: left;
  text-overflow: ellipsis; white-space: nowrap; cursor: pointer; appearance: none; }
.channel.plain { cursor: default; }
.line { color: var(--my-muted); font-size: 11px; }
.more { align-self: center; height: 28px; margin: 0; padding: 0 14px; border: 0; color: inherit; background: none; font: inherit; font-size: 12px; cursor: pointer; appearance: none; }
.more:disabled { cursor: default; }
</style>
