// 0.18.0: opening a picture large (PictureViewer.vue in GEM Shell's centred popover). Widget.vue provides it; any
// component drawing a picture injects it and calls it on the reader's click.
export type ViewPicture = (anchor: HTMLElement, picture: { url?: string; src?: string }, alt?: string, caption?: string) => void
export const VIEW_PICTURE = 'bugleViewPicture'
