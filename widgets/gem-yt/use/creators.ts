// creators — 0.4.0: Creators (moved from Widget.vue, GEM YT 0.27.0: the same code, what it needs from the rest read through d)
import { ref, computed } from 'vue'
import type { Channel } from '../core/items'
import type { CreatorCard } from '../parts/cards'
import { rateText } from '../core/items'
import { tagNamed } from '../core/tags'
import type { Mode, Page } from '../core/pages'
import type { ChannelSort } from '../use/channelPage'
import type { Tag, ShownTags, Tags } from '../core/tags'
import type { Info } from '../use/ledger'
import type { Ledger } from '../core/memory'
import type { Topic } from '../core/topics'
import type { Ref, ComputedRef, ShallowRef, Reactive } from 'vue'

/** What Creators needs from the rest of GEM YT (Widget.vue passes it, read when used). */
export interface CreatorsDeps {
  readonly AVATAR: { width: number; height: number; }
  readonly BANNER: { width: number; height: number; }
  readonly DEAD_MS: number
  readonly OPEN: number
  readonly RACK: number
  readonly channelSort: Ref<ChannelSort, ChannelSort>
  readonly channelView: Ref<string | null, string | null>
  readonly channels: Ref<Channel[]>
  readonly currentTag: ComputedRef<Tag | null>
  readonly hiddenHere: ComputedRef<number>
  readonly infos: ComputedRef<Map<string, Info>>
  readonly isPage: (v: unknown) => v is Page
  readonly lastPage: Ref<Page>
  readonly ledger: ShallowRef<Ledger, Ledger>
  readonly ledgerVersion: Ref<number, number>
  readonly loadVideos: (c: Channel, fresh: boolean, pictureCount?: number, prio?: number) => Promise<void>
  readonly mode: Ref<Mode>
  readonly noPicture: Reactive<Set<string>>
  readonly now: Ref<number, number>
  readonly picture: (url: string | undefined, size: { width: number; height: number }, prio?: number) => void
  readonly pictures: Reactive<Map<string, string>>
  readonly readEncouraged: () => Promise<void>
  readonly readNow: Set<string>
  readonly reading: Reactive<Set<string>>
  readonly runReads: () => Promise<void>
  readonly shownChannels: ComputedRef<{ id: string; name: string; handle?: string | undefined; avatar?: string | undefined; subscribers?: number | undefined; videos?: number | undefined; verified?: boolean | undefined; description?: string | undefined; }[]>
  readonly tags: ComputedRef<ShownTags>
  readonly tagsDoc: Ref<{ version: 1; aisles: { id: string; name: string; channels: string[]; out?: string[] | undefined; }[]; }, Tags | { version: 1; aisles: { id: string; name: string; channels: string[]; out?: string[] | undefined; }[]; }>
  readonly topics: ComputedRef<Topic[]>
  wanted: string[]
}

export function useCreators(d: CreatorsDeps) {
  // The channels the bar lets through (the tag, Show, the search), in its order: the racks' aisle, as tiles. The tiles
  // in view get their avatars and banners; a channel never read (or not for a week) is read, one at a time as GEM Shell
  // paces them (its banner, rhythm and topics come with it), like the racks in view; no video pictures.
  const creatorsPart = ref<{ toTop(): void } | null>(null)
  const READ_AGAIN_MS = 7 * 24 * 3600_000
  /** The topics of a channel shown on its tile: its keywords that your channels share, 3 at most. */
  const sharedTopics = computed(() => new Set(d.topics.value.map(t => t.term)))
  /** 1.0: a channel's card (Creators' tiles, the watch page's Channel part). */
  function cardOf(c: Channel): CreatorCard {
      const i = d.infos.value.get(c.id)
      const rec = d.ledger.value.channels[c.id]
      const banner = rec?.banner
      return {
        id: c.id, name: c.name, handle: c.handle,
        avatar: c.avatar ? d.pictures.get(c.avatar) : undefined,
        banner: banner ? d.pictures.get(banner) : undefined,
        bannerComing: !!banner && !d.noPicture.has(banner),
        subscribers: c.subscribers, latest: i?.latest, rate: rateText(i?.perWeek) || undefined, bars: i?.bars, flag: i?.flag, dim: i?.dim,
        ghost: !!i?.quiet && i.latest !== undefined && d.now.value - i.latest >= d.DEAD_MS,
        // a keyword that's a tag already shows as the tag (one kind of tag)
        topics: (rec?.about?.k ?? []).filter(k => sharedTopics.value.has(k) && !tagNamed(d.tagsDoc.value, k)).slice(0, 3),
        tags: d.tags.value.aisles.filter(a => a.channels.includes(c.id)).map(a => ({ id: a.id, name: a.name })),
        reading: d.reading.has(c.id),
      }
  }
  const creatorCards = computed<CreatorCard[]>(() => {
    void d.ledgerVersion.value
    return d.shownChannels.value.map(cardOf)
  })
  const creatorsEmpty = computed(() => (d.hiddenHere.value ? `The filter and the search hide ${d.hiddenHere.value}: Show all.` : d.currentTag.value ? `No channel tagged “${d.currentTag.value.name}” yet: ＋ on a tile tags it.` : undefined))
  function onCreatorsRange(ids: string[]) {
    if (d.mode.value !== 'creators') return
    const byId = new Map(d.channels.value.map(c => [c.id, c]))
    const toRead: string[] = []
    for (const id of ids) {
      const c = byId.get(id)
      if (!c) continue
      d.picture(c.avatar, d.AVATAR, d.RACK)
      d.picture(d.ledger.value.channels[id]?.banner, d.BANNER, d.RACK)
      const at = d.ledger.value.channels[id]?.readAt
      if (!d.readNow.has(id) && (at === undefined || Date.now() - at > READ_AGAIN_MS)) toRead.push(id)
    }
    d.wanted = toRead
    void d.runReads()
  }
  /** A tile, a channel's name: the channel's videos (0.9.0: their own page). */
  function openCreator(id: string) {
    const c = d.channels.value.find(x => x.id === id)
    if (!c) return
    if (d.mode.value !== 'channel' && d.isPage(d.mode.value)) d.lastPage.value = d.mode.value
    d.channelView.value = id
    d.channelSort.value = 'latest'   // 0.9.4: a channel opens on its latest videos
    d.mode.value = 'channel'
    void d.loadVideos(c, false, -1, d.OPEN)
    void d.readEncouraged()
  }
  return { creatorsPart, cardOf, creatorCards, creatorsEmpty, onCreatorsRange, openCreator }
}
