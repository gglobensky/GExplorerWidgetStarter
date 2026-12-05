// feed — 1.0, part 2: Feed (moved from Widget.vue, GEM YT 0.27.0: the same code, what it needs from the rest read through d)
import type { Video, Channel } from '../core/items'
import { agoShort, compact } from '../core/items'
import type { VideoCard, FeedSection } from '../parts/cards'
import { computed, reactive, watch } from 'vue'
import type { Mode } from '../core/pages'
import type { Tag } from '../core/tags'
import type { Ref, ComputedRef, Reactive } from 'vue'

/** What Feed needs from the rest of GEM YT (Widget.vue passes it, read when used). */
export interface FeedDeps {
  readonly AVATAR: { width: number; height: number; }
  readonly LATER: number
  readonly OPEN: number
  readonly THUMB: { width: number; height: number; }
  readonly channels: Ref<Channel[]>
  readonly currentTag: ComputedRef<Tag | null>
  readonly feedVideos: (id: string) => { id: string; title: string; thumbnail?: string | undefined; length?: number | undefined; live?: boolean | undefined; published?: string | undefined; publishedText?: string | undefined; views?: number | undefined; watched?: number | undefined; channelId?: string | undefined; channelHandle?: string | undefined; channelName?: string | undefined; channelAvatar?: string | undefined; }[] | undefined
  readonly feeds: Reactive<Map<string, Video[]>>
  readonly followed: ComputedRef<(v: Video) => Channel | undefined>
  readonly loadFeed: (id: string, fresh: boolean, pictureCount?: number, prio?: number) => Promise<void>
  readonly mode: Ref<Mode>
  readonly noPicture: Reactive<Set<string>>
  readonly now: Ref<number, number>
  readonly picture: (url: string | undefined, size: { width: number; height: number }, prio?: number) => void
  readonly pictures: Reactive<Map<string, string>>
  readonly prevVisit: Ref<number | null>
  readonly reading: Reactive<Set<string>>
  readonly scopeIds: ComputedRef<Set<string> | null>
  readonly sinceVideos: ComputedRef<{ v: Video; t: number; }[]>
  readonly time: (iso: string | undefined) => number | undefined
}

export function useFeed(d: FeedDeps) {
  // Since you were here, the latest from your channels (both narrowed by the bar's Tag), You may like without your
  // channels: the racks' featured shelves, as a page of cards. A card plays in the watch page's tiles.
  function loadFeeds(fresh: boolean) {
    void d.loadFeed('feed:subscriptions', fresh, 16, d.OPEN)
    void d.loadFeed('feed:home', fresh, 16, d.OPEN)
  }
  const agoOf = (v: Video) => { const t = d.time(v.published); return t !== undefined ? agoShort(t, d.now.value) : v.publishedText }
  function videoCard(v: Video, c?: Channel): VideoCard {
    const avatarUrl = c?.avatar ?? v.channelAvatar
    return {
      id: v.id, title: v.title, thumb: v.thumbnail ? d.pictures.get(v.thumbnail) : undefined,
      coming: !!v.thumbnail && !d.pictures.has(v.thumbnail) && !d.noPicture.has(v.thumbnail),
      length: v.length, live: v.live, watched: v.watched, channelName: c?.name ?? v.channelName,
      avatar: avatarUrl ? d.pictures.get(avatarUrl) : undefined,
      line: [agoOf(v), v.views !== undefined ? `${compact(v.views)} ${v.live ? 'watching' : v.views === 1 ? 'view' : 'views'}` : ''].filter(Boolean).join(' · '),
      channelId: c?.id,
    }
  }
  const feedSections = computed<FeedSection[]>(() => {
    const only = d.scopeIds.value
    const tag = d.currentTag.value ? ` tagged “${d.currentTag.value.name}”` : ''
    const since = d.sinceVideos.value
    const latest = (d.feeds.get('feed:subscriptions') ?? [])
      .map(v => ({ v, c: d.followed.value(v) }))
      .filter(({ c }) => !only || (c && only.has(c.id)))
    const mayLike = only ? [] : d.feedVideos('feed:home') ?? []
    return [
      ...(d.prevVisit.value ? [{
        id: 'since', title: 'Since you were here',
        note: since.length ? `${since.length} new from your channels${tag} since ${agoShort(d.prevVisit.value, d.now.value)}` : undefined,
        cards: since.map(({ v }) => videoCard(v, d.followed.value(v))),
        empty: `Nothing new from your channels${tag} since your last visit.`,
      }] : []),
      {
        id: 'latest', title: `Latest from your channels${tag}`, cards: latest.map(({ v, c }) => videoCard(v, c)),
        empty: d.reading.has('feed:subscriptions') ? '' : 'Nothing yet: ⟳ reads YouTube again.', reading: d.reading.has('feed:subscriptions'),
      },
      ...(only ? [] : [{
        id: 'mayLike', title: 'You may like', note: 'YouTube’s suggestions, without your own channels (Discover learns from them)',
        cards: mayLike.map(v => videoCard(v)), empty: d.reading.has('feed:home') ? '' : 'Nothing yet: ⟳ reads YouTube again.', reading: d.reading.has('feed:home'),
      }]),
    ]
  })
  /** The pictures of the cards shown (thumbnails, avatars): the first ones of each section, all of an opened one. */
  const feedShown = reactive(new Map<string, number>())
  function askFeedPictures() {
    for (const s of feedSections.value)
      for (const c of s.cards.slice(0, feedShown.get(s.id) ?? 8)) {
        const v = (d.feeds.get('feed:subscriptions') ?? []).find(x => x.id === c.id) ?? (d.feeds.get('feed:home') ?? []).find(x => x.id === c.id)
          ?? d.sinceVideos.value.find(x => x.v.id === c.id)?.v
        if (!v) continue
        d.picture(v.thumbnail, d.THUMB, d.OPEN)
        const ch = c.channelId ? d.channels.value.find(x => x.id === c.channelId) : undefined
        d.picture(ch?.avatar ?? v.channelAvatar, d.AVATAR, d.LATER)
      }
  }
  watch(() => (d.mode.value === 'feed' ? feedSections.value.map(s => s.cards.length).join() : ''), k => { if (k) askFeedPictures() })
  function onFeedShown(id: string, count: number) { feedShown.set(id, count); askFeedPictures() }
  return { loadFeeds, videoCard, feedSections, onFeedShown }
}
