// strip — The toolbar: a strip and its panel (moved from Widget.vue, GEM YT 0.27.0: the same code, what it needs from the rest read through d)
import { useToolbar } from '../use/toolbar'
import ToolbarPanel from '../parts/ToolbarPanel.vue'
import { watch, computed } from 'vue'
import { useVotes } from '../use/votes'
import { useEncourage } from '../use/encourage'
import type { WidgetSdk, WidgetSettings } from 'gexplorer/widgets'
import type { Channel, Video } from '../core/items'
import type { CreatorCard } from '../parts/cards'
import type { Ledger } from '../core/memory'
import type { Media } from '../use/nowPlaying'
import type { Ref, ComputedRef, ShallowRef } from 'vue'

/** What Strip needs from the rest of GEM YT (Widget.vue passes it, read when used). */
export interface StripDeps {
  readonly AVATAR: { width: number; height: number; }
  readonly BANNER: { width: number; height: number; }
  readonly HOME: string
  readonly OPEN: number
  readonly cardOf: (c: Channel) => CreatorCard
  readonly channels: Ref<Channel[]>
  readonly compactPlayer: ComputedRef<boolean>
  readonly currentUrl: Ref<string, string>
  readonly followed: ComputedRef<(v: Video) => Channel | undefined>
  readonly frame: Ref<HTMLElement | null>
  readonly ledger: ShallowRef<Ledger, Ledger>
  readonly ledgerVersion: Ref<number, number>
  readonly media: Ref<{ playing: boolean; time: number; duration: number; ended: boolean; pip?: boolean | undefined; } | null, Media | { playing: boolean; time: number; duration: number; ended: boolean; pip?: boolean | undefined; } | null>
  readonly nowInfo: Ref<Record<string, string | null>, Record<string, string | null>>
  readonly nowLine: ComputedRef<string>
  readonly nowWhat: ComputedRef<string>
  readonly openCreator: (id: string) => void
  readonly owner: Ref<{ videoId: string; channelId: string; name?: string | undefined; } | null, { videoId: string; channelId: string; name?: string | undefined; } | { videoId: string; channelId: string; name?: string | undefined; } | null>
  readonly picture: (url: string | undefined, size: { width: number; height: number; }, prio?: number) => void
  readonly sdk: WidgetSdk | undefined
  readonly settings: WidgetSettings | undefined
  readonly showTiles: ComputedRef<boolean>
  readonly snack: (text: string) => void
  readonly sound: Ref<{ playing: boolean; muted: boolean }>
  readonly status: Ref<string, string>
  readonly surface: any
  readonly web: any
}

export function useStrip(d: StripDeps) {
  const { watchingVideo, stripTitle, stripAvatar, stripInitial, canMedia, panelView, openPanel, toggleMedia, toggleMute, closePanel } = useToolbar({
    sdk: d.sdk, surface: () => d.surface, frame: d.frame, nowInfo: d.nowInfo, nowLine: d.nowLine, media: d.media, sound: d.sound, currentUrl: d.currentUrl, avatar: () => playingCard.value?.avatar,
    panelComponent: ToolbarPanel, snack: d.snack, status: d.status,
  })
  // In the sidebar, what's playing also goes in the header GEM Shell gives the widget ("GEM YT · <title>", scrolling)
  watch(() => (d.compactPlayer.value && d.showTiles.value ? d.nowWhat.value || null : null), t => {
    try { (d.sdk as any)?.ui?.()?.setHeaderStatus?.(t) } catch { /* an older GEM Shell, or a preview */ }
  }, { immediate: true })

  /** The playing channel, if it's one of yours: its card (pictures asked once it's known). */
  const playingChannel = computed(() => {
    const n = d.nowInfo.value
    const o = d.owner.value && d.owner.value.videoId === n.videoId ? d.owner.value : null
    if (!o && !n.channelHandle && !n.channelName) return undefined
    return d.followed.value({ id: '', title: '', channelId: o?.channelId, channelHandle: n.channelHandle ?? undefined, channelName: n.channelName ?? o?.name ?? undefined })
  })
  const playingCard = computed(() => { void d.ledgerVersion.value; const c = playingChannel.value; return c ? d.cardOf(c) : null })
  watch(playingChannel, c => {
    if (!c) return
    d.picture(c.avatar, d.AVATAR, d.OPEN)
    d.picture(d.ledger.value.channels[c.id]?.banner, d.BANNER, d.OPEN)
  })
  const playingInfo = computed(() => ({ name: d.nowInfo.value.channelName, handle: d.nowInfo.value.channelHandle }))

  // Dislikes and 💬 Comment (use/votes.ts)
  const { votes, openVotesCredit, quickComment } = useVotes({ sdk: d.sdk, on: () => d.settings?.values?.dislikes !== false, videoId: () => d.nowInfo.value.videoId, tilesShown: d.showTiles })

  /** The Channel part's name: its videos (their own page). */
  function openPlayingChannel(id: string) { d.openCreator(id) }
  function openHandle(handle: string) { void d.surface?.load(`https://www.youtube.com/${handle}/videos`) }

  async function home() {
    const r = await d.surface?.load(d.HOME)
    if (r && !r.ok) d.status.value = `Not loaded: ${r.error ?? r.reason}`
  }

  // Encourage this creator (use/encourage.ts)
  const { encouragedCount, creatorEncouraged, encouragedIds, readEncouraged, readEncouragedIds, encourageMenu } =
    useEncourage({ web: d.web, surface: () => d.surface, channelIds: () => d.channels.value.map(c => c.id), status: d.status })

  async function showBlocking(ev: MouseEvent) {
    const r = await d.surface?.showBlocking?.(ev.currentTarget as HTMLElement)
    if (r && !r.ok) d.status.value = `No menu: ${r.error ?? r.reason}`
  }
  return { watchingVideo, stripTitle, stripAvatar, stripInitial, canMedia, panelView, openPanel, toggleMedia, toggleMute, closePanel, playingChannel, playingCard, playingInfo, votes, openVotesCredit, quickComment, openPlayingChannel, openHandle, home, encouragedCount, creatorEncouraged, encouragedIds, readEncouraged, readEncouragedIds, encourageMenu, showBlocking }
}
