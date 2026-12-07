import { ref } from 'vue'
import type { WidgetSdk } from 'gexplorer/widgets'

// 0.5.0: stories' pictures. A widget never loads from the web itself: GEM Shell fetches the picture, re-encodes it
// (JPEG) and keeps it in the Bugle's image cache (made again when needed; sdk.mediaImageCreate, the Media capability).
// Asked for only where a picture is drawn, 3 at a time; one that fails isn't asked again this session.
// 0.5.2 (Guillaume, 2026-12-06): each picture has a state, so a page shows a picture coming ("Loading picture…") or
// one that couldn't be had ("Picture unavailable") rather than nothing; a story without a picture has no box.

// 0.18.0 (Guillaume: a picture clicked opens large): each size is its own copy (the cache's key is the address and the
// width: the viewer asks for a larger one), and a picture says which address it was made from (`url`), so a page can
// open it in the viewer (PictureViewer.vue).
// 0.25.4 (Guillaume: a player's face cut off by the crop): each picture asked with its focus (GEM Shell 2026-12-07,
// mediaImageCreate's focus: the faces in it, else its busiest part), its `position` the CSS object-position that keeps
// it in view where a page crops the picture (StoryPicture); older shells answer none: the centre, as before.
export type PictureState = 'none' | 'loading' | 'ready' | 'failed'
export type Picture = { state: PictureState; src?: string; url?: string; position?: string }
export type PictureOf = (url: string | undefined, width?: number) => Picture

const keyOf = (url: string, width: number) => `${width}|${url}`

export function useImages(sdk: WidgetSdk | undefined) {
  const ready = ref<Record<string, string>>({})
  const positions = ref<Record<string, string>>({})
  const failed = ref<Record<string, true>>({})
  const asked = new Set<string>()
  const queue: Array<{ url: string; width: number }> = []
  let running = 0

  function pump(): void {
    const create = sdk?.mediaImageCreate
    if (!create) return
    while (running < 3 && queue.length) {
      const { url, width } = queue.shift()!
      const key = keyOf(url, width)
      running++
      create({ type: 'url', url }, { width, storage: 'cache', focus: true })
        .then(image => {
          const f = image.focus
          if (f) positions.value = { ...positions.value, [key]: `${f.x}% ${f.y}%` }
          ready.value = { ...ready.value, [key]: image.url }
        })
        .catch(cause => {
          console.info('[gem-bugle] picture unavailable', url, cause instanceof Error ? cause.message : cause)
          failed.value = { ...failed.value, [key]: true }
        })
        .finally(() => { running--; pump() })
    }
  }

  /** The picture's state and, when ready, its address in GEM Shell (reactive), asking for it the first time. */
  const picture: PictureOf = (url, width = 640) => {
    if (!url) return { state: 'none' }
    const key = keyOf(url, width)
    const src = ready.value[key]
    if (src) return { state: 'ready', src, url, position: positions.value[key] }
    if (failed.value[key] || !sdk?.mediaImageCreate) return { state: 'failed', url }
    if (!asked.has(key)) {
      asked.add(key)
      queue.push({ url, width })
      queueMicrotask(pump)
    }
    return { state: 'loading', url }
  }

  return { picture }
}
